import "server-only";
import { cookies } from "next/headers";
import { readSessionToken, SESSION_COOKIE } from "./authSession";

export async function getAuthenticatedSession(): Promise<
  { steamId: string; token: string } | null
> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? readSessionToken(token) : null;
  return session && token ? { ...session, token } : null;
}

export async function getAuthenticatedSteamId(): Promise<string | null> {
  return (await getAuthenticatedSession())?.steamId ?? null;
}
