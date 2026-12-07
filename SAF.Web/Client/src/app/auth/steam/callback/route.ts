import { RelyingParty } from "openid";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getSiteUrl,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  STEAM_STATE_COOKIE,
} from "@/utils/authSession";

const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login";
const STEAM_ID_PATTERN = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;

function equalState(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function verifyAssertion(
  relyingParty: RelyingParty,
  callbackUrl: string,
): Promise<{ authenticated: boolean; claimedIdentifier?: string }> {
  return new Promise((resolve, reject) => {
    relyingParty.verifyAssertion(callbackUrl, (error, result) => {
      if (error) {
        reject(new Error(error.message));
      } else if (!result) {
        reject(new Error("Steam returned no OpenID assertion."));
      } else {
        resolve(result);
      }
    });
  });
}

function redirectWithError(siteUrl: URL, reason: string): NextResponse {
  const destination = new URL("/", siteUrl);
  destination.searchParams.set("auth", reason);
  const response = NextResponse.redirect(destination);
  response.cookies.set(STEAM_STATE_COOKIE, "", {
    httpOnly: true,
    secure: siteUrl.protocol === "https:",
    sameSite: "lax",
    path: "/auth/steam/callback",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const siteUrl = getSiteUrl();
  const query = new URL(request.url).searchParams;
  const state = query.get("state");
  const stateCookie = request.cookies.get(STEAM_STATE_COOKIE)?.value;

  if (!state || !stateCookie || !equalState(state, stateCookie)) {
    return redirectWithError(siteUrl, "error");
  }

  const entries = [...query.entries()].filter(([key]) => key.startsWith("openid."));
  if (new Set(entries.map(([key]) => key)).size !== entries.length) {
    return redirectWithError(siteUrl, "error");
  }

  const openid = new Map(entries);
  const expectedReturnTo = new URL("/auth/steam/callback", siteUrl);
  expectedReturnTo.searchParams.set("state", state);
  if (
    openid.get("openid.mode") !== "id_res" ||
    openid.get("openid.ns") !== "http://specs.openid.net/auth/2.0" ||
    openid.get("openid.op_endpoint") !== STEAM_OPENID_ENDPOINT ||
    openid.get("openid.return_to") !== expectedReturnTo.toString()
  ) {
    return redirectWithError(siteUrl, "error");
  }

  const relyingParty = new RelyingParty(
    expectedReturnTo.toString(),
    `${siteUrl.origin}/`,
    true,
    true,
    [],
  );

  const claimedIdentifier = openid.get("openid.claimed_id") ?? "";
  const steamId = STEAM_ID_PATTERN.exec(claimedIdentifier)?.[1];
  if (
    !steamId ||
    openid.get("openid.identity") !== claimedIdentifier
  ) {
    return redirectWithError(siteUrl, "error");
  }

  let assertion: Awaited<ReturnType<typeof verifyAssertion>>;
  try {
    assertion = await verifyAssertion(relyingParty, request.url);
  } catch (error) {
    console.error("Steam OpenID assertion verification failed.", error);
    return redirectWithError(siteUrl, "error");
  }

  if (!assertion.authenticated || assertion.claimedIdentifier !== claimedIdentifier) {
    return redirectWithError(siteUrl, "error");
  }

  const apiUrl = process.env.API_URL;
  if (!apiUrl) throw new Error("API_URL is required for Steam account verification.");

  let registrationResponse: Response;
  try {
    registrationResponse = await fetch(
      new URL(`/v1/auth/steam/${steamId}/registered`, apiUrl),
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
  } catch (error) {
    console.error("Could not check Steam account registration.", error);
    return redirectWithError(siteUrl, "error");
  }

  if (!registrationResponse.ok) {
    console.error(
      `Steam account registration check returned HTTP ${registrationResponse.status}.`,
    );
    return redirectWithError(siteUrl, "error");
  }

  const registration: unknown = await registrationResponse.json();
  if (
    !registration ||
    typeof registration !== "object" ||
    !("registered" in registration) ||
    typeof registration.registered !== "boolean"
  ) {
    throw new Error("The API returned an invalid Steam registration response.");
  }
  if (!registration.registered) {
    return redirectWithError(siteUrl, "not_registered");
  }

  const response = NextResponse.redirect(new URL("/", siteUrl));
  response.cookies.set(SESSION_COOKIE, createSessionToken(steamId), {
    httpOnly: true,
    secure: siteUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  response.cookies.set(STEAM_STATE_COOKIE, "", {
    httpOnly: true,
    secure: siteUrl.protocol === "https:",
    sameSite: "lax",
    path: "/auth/steam/callback",
    maxAge: 0,
  });
  return response;
}
