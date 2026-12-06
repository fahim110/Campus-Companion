
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, setSessionCookie } from "@/lib/auth";

export async function POST(request) {
  try {
    const body = await request.json();

    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = body.password;
    const studentId = body.studentId?.trim() || null;
    const department = body.department?.trim() || null;

    // Validate required fields
    if (!name || !email || !password) {
      return NextResponse.json(
        {
          success: false,
          message: "Name, email, and password are required.",
        },
        { status: 400 }
      );
    }

    if (name.length > 100) {
      return NextResponse.json(
        { success: false, message: "Name must not exceed 100 characters." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
      return NextResponse.json(
        { success: false, message: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return NextResponse.json(
        { success: false, message: "Password must be between 8 and 72 characters." },
        { status: 400 }
      );
    }

    if (studentId && studentId.length > 191) {
      return NextResponse.json(
        { success: false, message: "Student ID is too long." },
        { status: 400 }
      );
    }

    if (department && department.length > 100) {
      return NextResponse.json(
        { success: false, message: "Department must not exceed 100 characters." },
        { status: 400 }
      );
    }

    // Check for existing email
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { success: false, message: "An account with this email already exists." },
        { status: 409 }
      );
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Public registration always creates a STUDENT
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        studentId,
        department,
        role: "STUDENT",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        studentId: true,
        department: true,
        createdAt: true,
      },
    });

    // Automatically log in after registration
    const { token, expiresAt } = await createSession(user.id);

    const response = NextResponse.json(
      {
        success: true,
        message: "Registration successful.",
        user,
      },
      { status: 201 }
    );

    return setSessionCookie(response, token, expiresAt);
  } catch (error) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { success: false, message: "Email or student ID is already registered." },
        { status: 409 }
      );
    }

    console.error("Registration error:", error);

    return NextResponse.json(
      { success: false, message: "Something went wrong during registration." },
      { status: 500 }
    );
  }
}
