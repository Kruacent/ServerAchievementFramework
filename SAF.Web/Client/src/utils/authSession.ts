import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "saf_session";
export const STEAM_STATE_COOKIE = "saf_steam_state";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const STEAM_ID_PATTERN = /^\d{17}$/;

export function getSiteUrl(): URL {
  const siteUrl = new URL(process.env.SITE_URL ?? "http://localhost:3000");
  if (
    !["http:", "https:"].includes(siteUrl.protocol) ||
    siteUrl.pathname !== "/" ||
    siteUrl.search ||
    siteUrl.hash ||
    (siteUrl.protocol !== "https:" &&
      !["localhost", "127.0.0.1"].includes(siteUrl.hostname))
  ) {
    throw new Error("SITE_URL must be an HTTPS origin (HTTP is allowed for localhost).");
  }
  return siteUrl;
}

function getAuthSecret(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 bytes.");
  }
  return Buffer.from(secret);
}

function sign(payload: string): Buffer {
  return createHmac("sha256", getAuthSecret()).update(payload).digest();
}

export function createSessionToken(steamId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      steamId,
      expiresAt: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload).toString("base64url")}`;
}

export function readSessionToken(token: string): { steamId: string } | null {
  const [payload, signature, extra] = token.split(".");
  if (
    !payload ||
    !signature ||
    extra !== undefined ||
    !/^[A-Za-z0-9_-]+$/.test(payload) ||
    !/^[A-Za-z0-9_-]+$/.test(signature)
  ) {
    return null;
  }

  const expected = sign(payload);
  const received = Buffer.from(signature, "base64url");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return null;
  }

  let session: unknown;
  try {
    session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }

  if (
    !session ||
    typeof session !== "object" ||
    !("steamId" in session) ||
    !("expiresAt" in session) ||
    typeof session.steamId !== "string" ||
    !STEAM_ID_PATTERN.test(session.steamId) ||
    typeof session.expiresAt !== "number" ||
    session.expiresAt <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  return { steamId: session.steamId };
}
