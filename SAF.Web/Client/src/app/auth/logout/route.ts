import { NextRequest, NextResponse } from "next/server";
import { getSiteUrl, SESSION_COOKIE } from "@/utils/authSession";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== getSiteUrl().origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const siteUrl = getSiteUrl();
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: siteUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
