import { randomBytes } from "node:crypto";
import { RelyingParty } from "openid";
import { NextResponse } from "next/server";
import { getSiteUrl, STEAM_STATE_COOKIE } from "@/utils/authSession";

const STEAM_OPENID_IDENTIFIER = "https://steamcommunity.com/openid";
const STEAM_OPENID_ORIGIN = "https://steamcommunity.com";

function getAuthenticationUrl(
  relyingParty: RelyingParty,
): Promise<string> {
  return new Promise((resolve, reject) => {
    relyingParty.authenticate(STEAM_OPENID_IDENTIFIER, false, (error, url) => {
      if (error) {
        reject(new Error(error.message));
      } else if (!url) {
        reject(new Error("Steam did not provide an authentication URL."));
      } else {
        resolve(url);
      }
    });
  });
}

export async function GET() {
  const siteUrl = getSiteUrl();
  const state = randomBytes(32).toString("base64url");
  const callbackUrl = new URL("/auth/steam/callback", siteUrl);
  callbackUrl.searchParams.set("state", state);
  const relyingParty = new RelyingParty(
    callbackUrl.toString(),
    `${siteUrl.origin}/`,
    true,
    true,
    [],
  );

  let authenticationUrl: string;
  try {
    authenticationUrl = await getAuthenticationUrl(relyingParty);
  } catch (error) {
    console.error("Could not start Steam OpenID authentication.", error);
    return NextResponse.json(
      { error: "Steam authentication could not be started." },
      { status: 502 },
    );
  }

  const destination = new URL(authenticationUrl);
  if (
    destination.origin !== STEAM_OPENID_ORIGIN ||
    destination.pathname !== "/openid/login"
  ) {
    throw new Error("Steam returned an unexpected authentication URL.");
  }

  const response = NextResponse.redirect(destination);
  response.cookies.set(STEAM_STATE_COOKIE, state, {
    httpOnly: true,
    secure: siteUrl.protocol === "https:",
    sameSite: "lax",
    path: "/auth/steam/callback",
    maxAge: 10 * 60,
  });
  return response;
}
