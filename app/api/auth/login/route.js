
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, setSessionCookie } from "@/lib/auth";

export async function POST(request) {
  try {
    const body = await request.json();

    const email = body.email?.trim().toLowerCase();
    const password = body.password;

    if (!email || !password || typeof password !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Email and password are required.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    // Use the same message for an unknown email and incorrect password
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email or password.",
        },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "This account has been deactivated.",
        },
        { status: 403 }
      );
    }

    const { token, expiresAt } = await createSession(user.id);

    const { passwordHash, ...safeUser } = user;

    const response = NextResponse.json(
      {
        success: true,
        message: "Login successful.",
        user: safeUser,
      },
      { status: 200 }
    );

    return setSessionCookie(response, token, expiresAt);
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong during login.",
      },
      { status: 500 }
    );
  }
}
