
import { NextResponse } from "next/server";
import crypto from "crypto";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { encryptToken } from "@/lib/google-token-crypto";


const STATE_COOKIE = "google_calendar_oauth_state";

function redirectToCalendar(request, status) {
  const url = new URL("/calendar", request.url);
  url.searchParams.set("google", status);

  const response = NextResponse.redirect(url);
  response.cookies.set(STATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);

    if (error) {
      return error;
    }

    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const returnedState = searchParams.get("state");
    const googleError = searchParams.get("error");

    const savedState = request.cookies.get(STATE_COOKIE)?.value;

    if (
      !returnedState ||
      !savedState ||
      returnedState.length !== savedState.length ||
      !crypto.timingSafeEqual(
        Buffer.from(returnedState),
        Buffer.from(savedState)
      )
    ) {
      return redirectToCalendar(request, "error");
    }

    if (googleError || !code) {
      return redirectToCalendar(request, "error");
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token) {
      return redirectToCalendar(request, "error");
    }

    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({
      auth: oauth2Client,
      version: "v2",
    });

    const { data: profile } = await oauth2.userinfo.get();

    if (!profile.email) {
      return redirectToCalendar(request, "error");
    }

    const existingAccount =
      await prisma.googleCalendarAccount.findUnique({
        where: { userId: user.id },
      });

    const refreshTokenEncrypted = tokens.refresh_token
      ? encryptToken(tokens.refresh_token)
      : existingAccount?.refreshTokenEncrypted;

    if (!refreshTokenEncrypted) {
      return redirectToCalendar(request, "error");
    }

    const accountData = {
      googleEmail: profile.email,
      accessTokenEncrypted: encryptToken(tokens.access_token),
      refreshTokenEncrypted,
      expiresAt: tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : null,
      calendarId: existingAccount?.calendarId || "primary",
    };

    await prisma.googleCalendarAccount.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        ...accountData,
      },
      update: accountData,
    });

    return redirectToCalendar(request, "connected");
  } catch (error) {
    console.error("Google Calendar callback error:", error);
    return NextResponse.redirect(
      new URL("/calendar?google=error", request.url)
    );
  }
}
