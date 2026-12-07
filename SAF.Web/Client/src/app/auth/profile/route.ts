import { NextRequest, NextResponse } from "next/server";
import { ApiError, getPlayer } from "@/utils/api";
import { readSessionToken, SESSION_COOKIE } from "@/utils/authSession";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? readSessionToken(token) : null;
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const player = await getPlayer(`${session.steamId}@steam`);
    return NextResponse.json(
      {
        userName: player?.userName ?? null,
        avatar: player?.avatar ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not load the signed-in Steam profile.", error);
    const status = error instanceof ApiError ? error.status : 502;
    return NextResponse.json(
      { error: "Steam profile is unavailable." },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
