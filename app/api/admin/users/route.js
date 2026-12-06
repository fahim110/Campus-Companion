
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// GET: List all registered users (admin only)
export async function GET(request) {
  try {
    const { user, error } = await requireAdmin(request);

    if (error) return error;

    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        studentId: true,
        department: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        organizerProfile: {
          select: {
            organizationName: true,
            organizationType: true,
            isVerified: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Users retrieved successfully.",
        count: users.length,
        users,
        requestedBy: user.id,
      },
      { status: 200 }
    );
    
    } catch (error) {
        // Preserve Next.js internal rendering signals
        unstable_rethrow(error);

        console.error("Admin users error:", error);

        return NextResponse.json(
            {
            success: false,
            message: "Something went wrong while retrieving users.",
            },
            { status: 500 }
        );
    }
}
