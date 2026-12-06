
import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

const COOKIE_NAME = "campus_companion_session";
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

// Generate a random session token
export function generateSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

// Hash the token before storing it in the database
export function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Create a database session
export async function createSession(userId) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DURATION);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
  });

  return { token, expiresAt };
}

// Attach the session cookie to an API response
export function setSessionCookie(response, token, expiresAt) {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return response;
}

// Get the currently authenticated user
export async function getCurrentUser(request) {
  if (!request?.cookies) {
    return null;
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    return null;
  }

  const tokenHash = hashSessionToken(token);

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          studentId: true,
          department: true,
          bio: true,
          interests: true,
          avatarUrl: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt <= new Date() || !session.user.isActive) {
    await prisma.session.delete({
      where: { id: session.id },
    });

    return null;
  }

  return session.user;
}

// Require an authenticated user
export async function requireAuth(request) {
  const user = await getCurrentUser(request);

  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  return { user, error: null };
}

// Require a specific role
export async function requireRole(allowedRoles, request) {
  const result = await requireAuth(request);

  if (result.error) return result;

  if (!allowedRoles.includes(result.user.role)) {
    return {
      user: null,
      error: NextResponse.json(
        {
          success: false,
          message: "You do not have permission to perform this action.",
        },
        { status: 403 }
      ),
    };
  }

  return result;
}

// Require administrator access
export async function requireAdmin(request) {
  return requireRole(["ADMIN"], request);
}

// Delete the current session
export async function deleteCurrentSession(request) {
  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return;

  const tokenHash = hashSessionToken(token);

  await prisma.session.deleteMany({
    where: { tokenHash },
  });
}

// Clear the session cookie
export function clearSessionCookie(response) {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
