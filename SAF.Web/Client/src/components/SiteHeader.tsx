"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LOCALE_COOKIE, locales, type Locale } from "@/utils/i18n";
import { Avatar } from "./ui";
import { useI18n } from "./I18nProvider";

type SteamProfile = { userName: string | null; avatar: string | null };

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale } = useI18n();
  const [steamId, setSteamId] = useState<string | null>(null);
  const [steamProfile, setSteamProfile] = useState<SteamProfile | null>(null);
  const [profileUnavailable, setProfileUnavailable] = useState(false);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [authError, setAuthError] = useState<"unavailable" | "not_registered" | null>(null);

  const links = [
    { href: "/", label: t.nav.achievements },
    { href: "/leaderboard", label: t.nav.leaderboard },
    { href: "/players", label: t.nav.players },
  ];
  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/" || pathname.startsWith("/achievements")
      : pathname.startsWith(href);

  function choose(next: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  useEffect(() => {
    let active = true;
    const queryError = new URLSearchParams(window.location.search).get("auth");
    if (queryError === "not_registered") {
      setAuthError("not_registered");
    } else if (queryError === "error") {
      setAuthError("unavailable");
    }

    async function loadAuthentication() {
      let hasSession = false;
      try {
        const response = await fetch("/auth/session", { cache: "no-store" });
        if (!response.ok) throw new Error("Session status request failed.");
        const session: unknown = await response.json();
        if (
          !session ||
          typeof session !== "object" ||
          !("steamId" in session) ||
          (session.steamId !== null && typeof session.steamId !== "string")
        ) {
          throw new Error("Session status response was invalid.");
        }
        if (!active) return;
        setSteamId(session.steamId);

        if (!session.steamId) return;
        hasSession = true;

        const profileResponse = await fetch("/auth/profile", { cache: "no-store" });
        if (!profileResponse.ok) throw new Error("Steam profile request failed.");
        const profile: unknown = await profileResponse.json();
        if (
          !profile ||
          typeof profile !== "object" ||
          !("userName" in profile) ||
          (profile.userName !== null && typeof profile.userName !== "string") ||
          !("avatar" in profile) ||
          (profile.avatar !== null && typeof profile.avatar !== "string")
        ) {
          throw new Error("Steam profile response was invalid.");
        }
        if (active) {
          setSteamProfile({ userName: profile.userName, avatar: profile.avatar });
        }
      } catch {
        if (active) {
          if (hasSession) setProfileUnavailable(true);
          else setAuthError("unavailable");
        }
      } finally {
        if (active) setAuthLoaded(true);
      }
    }

    void loadAuthentication();

    return () => {
      active = false;
    };
  }, []);

  async function signOut() {
    try {
      const response = await fetch("/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign-out request failed.");
      setSteamId(null);
      setSteamProfile(null);
      setProfileUnavailable(false);
      setAuthError(null);
      router.replace("/");
    } catch {
      setAuthError("unavailable");
    }
  }

  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-1 px-5 py-4 sm:px-8">
        <Link href="/" className="font-semibold text-ink">
          SAF
        </Link>

        <nav className="order-last flex w-full gap-6 text-sm sm:order-none sm:w-auto">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={active ? "text-ink" : "text-muted hover:text-ink"}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-4 text-sm">
          <div role="group" aria-label={t.language} className="flex gap-3">
            {locales.map((code) => (
              <button
                key={code}
                type="button"
                lang={code}
                onClick={() => choose(code)}
                aria-pressed={code === locale}
                className={
                  code === locale
                    ? "cursor-default text-ink underline underline-offset-4"
                    : "cursor-pointer text-muted hover:text-ink"
                }
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          {authLoaded &&
            (steamId ? (
              <>
                <Link
                  href={`/players/${encodeURIComponent(`${steamId}@steam`)}`}
                  className="flex min-w-0 items-center gap-2 text-muted hover:text-ink"
                >
                  <Avatar
                    player={{
                      userID: `${steamId}@steam`,
                      userName: steamProfile?.userName ?? null,
                      avatar: steamProfile?.avatar ?? null,
                    }}
                    size={28}
                  />
                  <span className="max-w-36 truncate">
                    {steamProfile?.userName?.trim() || t.auth.account}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="text-muted hover:text-ink"
                >
                  {t.auth.logout}
                </button>
              </>
            ) : (
              <Link href="/auth/steam" className="text-muted hover:text-ink">
                {t.auth.login}
              </Link>
            ))}
        </div>
      </div>
      {authError && (
        <p role="alert" className="mx-auto max-w-5xl px-5 pb-3 text-sm text-muted sm:px-8">
          {authError === "not_registered" ? t.auth.notRegistered : t.auth.error}
        </p>
      )}
      {profileUnavailable && (
        <p role="status" className="mx-auto max-w-5xl px-5 pb-3 text-sm text-muted sm:px-8">
          {t.auth.profileUnavailable}
        </p>
      )}
    </header>
  );
}
