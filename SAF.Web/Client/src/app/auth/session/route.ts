import { NextRequest, NextResponse } from "next/server";
import {
  getSiteUrl,
  readSessionToken,
  SESSION_COOKIE,
} from "@/utils/authSession";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ steamId: null }, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  const session = readSessionToken(token);
  const response = NextResponse.json(
    { steamId: session?.steamId ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );

  if (!session) {
    const siteUrl = getSiteUrl();
    response.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      secure: siteUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}
