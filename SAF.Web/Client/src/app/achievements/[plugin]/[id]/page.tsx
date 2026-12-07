import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  PlayerLink,
  ProgressBar,
  Trophy,
  emptyClass,
  sectionTitleClass,
  titleClass,
} from "@/components/ui";
import {
  getAchievement,
  type AchievementDetail,
  type AchievementRef,
  getHiddenAchievement,
  type HiddenAchievementDetail,
} from "@/utils/api";
import { decodeParam } from "@/utils/format";
import { getI18n } from "@/utils/locale";
import { getAuthenticatedSession } from "@/utils/viewer";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ plugin: string; id: string }> };
type AchievementPageData =
  | { achievement: AchievementDetail; personalHidden: false }
  | { achievement: HiddenAchievementDetail; personalHidden: true };

async function readRef(params: Props["params"]): Promise<AchievementRef> {
  const { plugin, id } = await params;
  return { plugin: decodeParam(plugin), achievement_id: decodeParam(id) };
}

async function getAchievementForViewer(
  ref: AchievementRef,
): Promise<AchievementPageData | null> {
  const achievement = await getAchievement(ref);
  if (achievement) return { achievement, personalHidden: false };

  const session = await getAuthenticatedSession();
  if (!session) return null;

  const hiddenAchievement = await getHiddenAchievement(ref, session.token);
  if (!hiddenAchievement) return null;

  return {
    achievement: hiddenAchievement,
    personalHidden: true,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t }, achievement] = await Promise.all([
    getI18n(),
    getAchievementForViewer(await readRef(params)),
  ]);
  return {
    title: achievement?.achievement.achName ?? t.achievement.notFound,
  };
}

export default async function AchievementPage({ params }: Props) {
  const [{ t, percent, date }, achievement] = await Promise.all([
    getI18n(),
    getAchievementForViewer(await readRef(params)),
  ]);
  if (!achievement) notFound();
  const { achievement: details, personalHidden } = achievement;

  return (
    <>
      <Link href="/" className="text-sm text-muted hover:text-ink">
        ← {t.achievement.back}
      </Link>

      <header className="mt-8 mb-14">
        <div className="flex items-start gap-4">
          <Trophy
            state={details.hidden === 1 ? "hidden" : "unlocked"}
            size={44}
          />
          <div className="min-w-0 flex-1">
            <h1 className={titleClass}>{details.achName}</h1>
            <p className="mt-2">{details.description || t.noDescription}</p>
            <p className="mt-1 text-sm text-muted">{details.category}</p>
          </div>
        </div>

        <p className="mt-8 text-sm text-muted">
          <span className="text-base tabular-nums text-ink">
            {percent(details.percent_completed)}
          </span>{" "}
          {t.achievement.share}
        </p>
        <ProgressBar percent={details.percent_completed} className="mt-3" />
      </header>

      <section>
        <h2 className={sectionTitleClass}>
          {t.achievement.unlockedBy(details.players_count)}
        </h2>
        {details.players.length === 0 ? (
          <p className={emptyClass}>{t.achievement.nobody}</p>
        ) : (
          <ul>
            {details.players.map((player) => (
              <li
                key={player.userID}
                className="flex items-center justify-between gap-4 border-t border-line py-3"
              >
                <PlayerLink player={player} />
                <span className="shrink-0 text-sm text-muted">
                  {date(player.obtained_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
