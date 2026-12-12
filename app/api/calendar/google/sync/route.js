
import { NextResponse } from "next/server";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { decryptToken, encryptToken } from "@/lib/google-token-crypto";


export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);

    if (error) {
      return error;
    }

    const account = await prisma.googleCalendarAccount.findUnique({
      where: { userId: user.id },
    });

    if (!account) {
      return NextResponse.json(
        {
          success: false,
          message: "Connect your Google Calendar first.",
        },
        { status: 400 }
      );
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    oauth2Client.setCredentials({
      access_token: decryptToken(account.accessTokenEncrypted),
      refresh_token: account.refreshTokenEncrypted
        ? decryptToken(account.refreshTokenEncrypted)
        : undefined,
    });

    await oauth2Client.getAccessToken();

    const credentials = oauth2Client.credentials;

    if (!credentials.access_token) {
      throw new Error("Unable to refresh Google access token.");
    }

    await prisma.googleCalendarAccount.update({
      where: { userId: user.id },
      data: {
        accessTokenEncrypted: encryptToken(credentials.access_token),
        expiresAt: credentials.expiry_date
          ? new Date(credentials.expiry_date)
          : account.expiresAt,
      },
    });

    const calendar = google.calendar({
      version: "v3",
      auth: oauth2Client,
    });

    const events = await prisma.calendarEvent.findMany({
      where: {
        userId: user.id,
        source: "CUSTOM",
      },
      orderBy: {
        startsAt: "asc",
      },
    });

    let syncedCount = 0;

    for (const event of events) {
      const startDate = new Date(event.startsAt);
      const endDate = event.endsAt
        ? new Date(event.endsAt)
        : new Date(startDate.getTime() + 60 * 60 * 1000);

      let googleEvent;

      if (event.allDay) {
        const endDay = event.endsAt
          ? endDate
          : new Date(startDate.getTime() + 24 * 60 * 60 * 1000);

        googleEvent = {
          summary: event.title,
          description: event.description || "",
          start: {
            date: startDate.toISOString().slice(0, 10),
          },
          end: {
            date: endDay.toISOString().slice(0, 10),
          },
        };
      } else {
        googleEvent = {
          summary: event.title,
          description: event.description || "",
          start: {
            dateTime: startDate.toISOString(),
          },
          end: {
            dateTime: endDate.toISOString(),
          },
        };
      }

      let result;

      if (event.googleEventId) {
        try {
          result = await calendar.events.update({
            calendarId: account.calendarId || "primary",
            eventId: event.googleEventId,
            requestBody: googleEvent,
          });
        } catch (updateError) {
          if (updateError.code !== 404) {
            throw updateError;
          }
        }
      }

      if (!result) {
        result = await calendar.events.insert({
          calendarId: account.calendarId || "primary",
          requestBody: googleEvent,
        });
      }

      if (result.data.id) {
        await prisma.calendarEvent.updateMany({
          where: {
            id: event.id,
            userId: user.id,
            source: "CUSTOM",
          },
          data: {
            googleEventId: result.data.id,
          },
        });

        syncedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      message: "Google Calendar sync completed successfully.",
      syncedCount,
    });
  } catch (error) {
    console.error("Google Calendar sync error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Google Calendar sync failed. Please check your connection.",
      },
      { status: 500 }
    );
  }
}
