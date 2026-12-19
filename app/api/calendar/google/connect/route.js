
import { NextResponse } from "next/server";
import crypto from "crypto";
import { google } from "googleapis";
import { requireAuth } from "@/lib/auth";


const STATE_COOKIE = "google_calendar_oauth_state";

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);

    if (error) {
      return error;
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      return NextResponse.json(
        {
          success: false,
          message: "Google OAuth configuration is incomplete.",
        },
        { status: 500 }
      );
    }

    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri
    );

    const state = crypto.randomBytes(32).toString("hex");

    const authorizationUrl = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: true,
      scope: [
        "openid",
        "email",
        "profile",
        "https://www.googleapis.com/auth/calendar.events",
      ],
      state,
    });

    const response = NextResponse.redirect(authorizationUrl);

    response.cookies.set(STATE_COOKIE, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 10 * 60,
    });

    return response;
  } catch (error) {
    console.error("Google Calendar connect error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to start Google Calendar connection.",
      },
      { status: 500 }
    );
  }
}
