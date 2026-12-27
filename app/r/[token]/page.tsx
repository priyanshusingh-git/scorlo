import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { cache } from "react";
import { getPublicRankingByToken, type RankingShareTheme } from "@/lib/queries/ranking-shares";
import { rateLimit } from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

const isPublicRankingRateLimited = cache(async () => {
  const head = await headers();
  const ip =
    head.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    head.get("x-real-ip")?.trim() ||
    "anonymous";
  const result = await rateLimit(ip, {
    scope: "public_ranking_view",
    limit: 60,
    windowMs: 60 * 1000
  });
  return !result.success;
});

type ThemeStyles = {
  pageBg: string;
  cardBg: string;
  cardBorder: string;
  surfaceBg: string;
  surfaceBorder: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  badgeBg: string;
  badgeText: string;
  ink: string;
  muted: string;
  accent: string;
  gold: string;
  divider: string;
};

const THEME_STYLES: Record<RankingShareTheme, ThemeStyles> = {
  midnight: {
    pageBg: "bg-[#09121d]",
    cardBg: "bg-gradient-to-br from-[#0b1623] to-[#162d42]",
    cardBorder: "border-white/15",
    surfaceBg: "bg-white/[0.06]",
    surfaceBorder: "border-white/15",
    pillBg: "bg-[#0e807b]/25",
    pillBorder: "border-[#5ed4cb]/35",
    pillText: "text-[#9beee7]",
    badgeBg: "bg-[#e9cb57]/20",
    badgeText: "text-[#f6d87b]",
    ink: "text-[#fffaf3]",
    muted: "text-[#dce7ef]/75",
    accent: "text-[#4fd1c5]",
    gold: "text-[#f0c85a]",
    divider: "border-white/15"
  },
  teal: {
    pageBg: "bg-[#052a2c]",
    cardBg: "bg-gradient-to-br from-[#073b3e] to-[#0d6e6a]",
    cardBorder: "border-white/20",
    surfaceBg: "bg-white/[0.09]",
    surfaceBorder: "border-white/20",
    pillBg: "bg-white/15",
    pillBorder: "border-white/30",
    pillText: "text-[#fffaf3]",
    badgeBg: "bg-[#f6d87b]/20",
    badgeText: "text-[#fae194]",
    ink: "text-[#fffaf3]",
    muted: "text-[#e5f6f3]/80",
    accent: "text-[#b5f4ed]",
    gold: "text-[#f7d56e]",
    divider: "border-white/20"
  },
  cream: {
    pageBg: "bg-[#f2ede5]",
    cardBg: "bg-gradient-to-br from-[#fffaf3] to-[#eae2d5]",
    cardBorder: "border-[#102031]/15",
    surfaceBg: "bg-[#fffdfa]/85",
    surfaceBorder: "border-[#102031]/12",
    pillBg: "bg-[#d2eeea]",
    pillBorder: "border-[#0e807b]/25",
    pillText: "text-[#095c60]",
    badgeBg: "bg-[#f9ebd1]",
    badgeText: "text-[#875614]",
    ink: "text-[#102031]",
    muted: "text-[#536273]",
    accent: "text-[#0e807b]",
    gold: "text-[#b57529]",
    divider: "border-[#102031]/12"
  },
  obsidian: {
    pageBg: "bg-[#08090c]",
    cardBg: "bg-gradient-to-br from-[#0c0d10] to-[#1b1d24]",
    cardBorder: "border-[#e8c876]/20",
    surfaceBg: "bg-white/[0.045]",
    surfaceBorder: "border-[#e8c876]/15",
    pillBg: "bg-[#dab256]/15",
    pillBorder: "border-[#e8c876]/35",
    pillText: "text-[#f6df98]",
    badgeBg: "bg-white/10",
    badgeText: "text-[#e6c36a]",
    ink: "text-[#faf8f5]",
    muted: "text-[#d4d6e0]/70",
    accent: "text-[#e6c36a]",
    gold: "text-[#e6c36a]",
    divider: "border-white/12"
  },
  indigo: {
    pageBg: "bg-[#0d0b29]",
    cardBg: "bg-gradient-to-br from-[#121036] to-[#241e63]",
    cardBorder: "border-[#c4b5fd]/20",
    surfaceBg: "bg-white/[0.065]",
    surfaceBorder: "border-[#c4b5fd]/20",
    pillBg: "bg-[#8b5cf6]/25",
    pillBorder: "border-[#c4b5fd]/40",
    pillText: "text-[#e2d8ff]",
    badgeBg: "bg-[#38bdf8]/20",
    badgeText: "text-[#bae6fd]",
    ink: "text-[#f8f7ff]",
    muted: "text-[#ddd6fe]/75",
    accent: "text-[#a5b4fc]",
    gold: "text-[#f5d073]",
    divider: "border-[#ddd6fe]/16"
  }
};

function getFocusTitle(key: "percentage" | "cgpa" | "latest") {
  if (key === "cgpa") return "CGPA RANK";
  if (key === "percentage") return "PERCENTAGE RANK";
  return "LATEST SGPA RANK";
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  if (await isPublicRankingRateLimited()) {
    return {
      title: "Too many requests · Scorlo",
      robots: { index: false, follow: false }
    };
  }

  const { token } = await params;
  const data = await getPublicRankingByToken(token);

  if (!data) {
    return {
      title: "Ranking unavailable · Scorlo",
      robots: { index: false, follow: false }
    };
  }

  const primaryScope = data.scopes[0];
  const focus = primaryScope.metrics.find((m) => m.key === data.focus_metric) ?? primaryScope.metrics[0];
  const displayName = data.student.name?.trim() || "Scorlo Student";
  const scopeLabel = data.scopes.length > 1 ? "Branch & Batch Ranking" : primaryScope.label;
  const rankText = focus.rank !== null ? `Rank ${focus.rank}` : "Standings";
  const title = `${displayName} — ${rankText} (${focus.label}) · Scorlo`;
  const description = `${scopeLabel} · ${focus.percentile_label} · Live verified ranking on Scorlo.`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: "website"
    }
  };
}

export default async function PublicRankingPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  if (await isPublicRankingRateLimited()) {
    return (
      <main className="flex min-h-[100svh] items-center justify-center bg-[#f2ede5] px-4 py-12 text-[#102031]">
        <div className="w-full max-w-md rounded-3xl border border-[#d7cbb9] bg-[#fffaf3] p-8 text-center shadow-[0_20px_50px_-24px_rgba(16,32,49,0.2)]">
          <h1 className="text-2xl font-bold tracking-tight">Too many requests</h1>
          <p className="mt-2.5 text-sm leading-6 text-[#536273]">
            Please wait a moment before refreshing this ranking link.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#102031] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Go to Scorlo
          </Link>
        </div>
      </main>
    );
  }

  const { token } = await params;
  const data = await getPublicRankingByToken(token);

  if (!data) {
    return (
      <main className="flex min-h-[100svh] items-center justify-center bg-[#f2ede5] px-4 py-12 text-[#102031]">
        <div className="w-full max-w-md rounded-3xl border border-[#d7cbb9] bg-[#fffaf3] p-8 text-center shadow-[0_20px_50px_-24px_rgba(16,32,49,0.2)]">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm">
            <img src="/brand/scorlo-logo.svg" alt="Scorlo" className="h-9 w-auto object-contain" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Ranking link unavailable</h1>
          <p className="mt-2.5 text-sm leading-6 text-[#536273]">
            This ranking card is private, has been revoked by the student, or does not exist.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#102031] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Go to Scorlo
          </Link>
        </div>
      </main>
    );
  }

  const theme = THEME_STYLES[data.theme];
  const isDualScope = data.scopes.length > 1;
  const primaryScope = data.scopes[0];
  const focusTitle = getFocusTitle(data.focus_metric);
  const displayName = data.student.name?.trim() || "Scorlo Student";
  const metaLine = [
    data.student.branch_name ?? data.student.course_name,
    data.student.passing_year ? `Batch ${data.student.passing_year}` : null
  ]
    .filter(Boolean)
    .join(" · ");

  const metricGridClass =
    primaryScope.metrics.length === 1
      ? "grid-cols-1"
      : primaryScope.metrics.length === 2
      ? "grid-cols-2"
      : "grid-cols-3";

  return (
    <main className={`flex min-h-[100svh] flex-col items-center justify-center px-4 py-8 sm:py-12 ${theme.pageBg}`}>
      <article
        className={`relative w-full max-w-[560px] overflow-hidden rounded-[32px] border p-6 shadow-[0_32px_90px_-30px_rgba(0,0,0,0.55)] sm:p-8 ${theme.cardBg} ${theme.cardBorder}`}
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fffaf3] p-1.5 shadow-sm">
              <img src="/brand/scorlo-logo.svg" alt="Scorlo" className="h-full w-auto object-contain" />
            </div>
            <div>
              <div className={`text-lg font-extrabold leading-tight tracking-tight ${theme.ink}`}>
                Scorlo
              </div>
              <div className={`text-[11px] font-semibold ${theme.muted}`}>
                Live Academic Standings
              </div>
            </div>
          </div>

          <span
            className={`inline-flex items-center rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] ${theme.badgeBg} ${theme.badgeText}`}
          >
            {isDualScope ? "Branch & Batch" : primaryScope.label}
          </span>
        </header>

        {/* Hero spotlight */}
        <section
          className={`mt-5 rounded-3xl border px-5 py-5 text-center sm:py-6 ${theme.surfaceBg} ${theme.surfaceBorder}`}
        >
          <p className={`text-[11px] font-bold uppercase tracking-[0.2em] ${theme.gold}`}>
            {focusTitle}
          </p>

          {isDualScope ? (
            <div className={`mt-3.5 grid grid-cols-2 divide-x ${theme.divider}`}>
              {data.scopes.map((scope) => {
                const m = scope.metrics.find((item) => item.key === data.focus_metric) ?? scope.metrics[0];
                return (
                  <div key={scope.key} className="px-3">
                    <div className={`text-[10px] font-bold uppercase tracking-[0.16em] ${theme.muted}`}>
                      {scope.key === "branch" ? "Branch" : "Batch"}
                    </div>
                    <div
                      className={`mt-1.5 text-5xl font-extrabold leading-none tracking-[-0.06em] sm:text-6xl ${theme.ink}`}
                      aria-label={m.rank !== null ? `${scope.label} rank ${m.rank}` : "Unranked"}
                    >
                      {m.rank !== null ? m.rank : "—"}
                    </div>
                    <div className="mt-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-bold ${theme.pillBg} ${theme.pillBorder} ${theme.pillText}`}
                      >
                        {m.percentile_label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            (() => {
              const focus =
                primaryScope.metrics.find((m) => m.key === data.focus_metric) ?? primaryScope.metrics[0];
              return (
                <>
                  <div
                    className={`mt-1.5 text-6xl font-extrabold leading-none tracking-[-0.06em] sm:text-7xl ${theme.ink}`}
                    aria-label={focus.rank !== null ? `Rank ${focus.rank}` : "Unranked"}
                  >
                    {focus.rank !== null ? focus.rank : "—"}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold ${theme.pillBg} ${theme.pillBorder} ${theme.pillText}`}
                    >
                      {focus.percentile_label}
                    </span>
                  </div>
                </>
              );
            })()
          )}
        </section>

        {/* Compact metric tiles matching the PNG card layout */}
        <section
          className={`mt-4 grid gap-2.5 sm:gap-3 ${metricGridClass}`}
          aria-label="Ranking metrics"
        >
          {primaryScope.metrics.map((metric, idx) => {
            const isFocused = metric.key === data.focus_metric;
            const branchMetric = isDualScope ? data.scopes[0].metrics[idx] : null;
            const batchMetric = isDualScope ? data.scopes[1].metrics[idx] : null;

            return (
              <div
                key={metric.key}
                className={`rounded-2xl border p-3.5 sm:p-4 ${
                  isFocused
                    ? `${theme.pillBg} ${theme.pillBorder}`
                    : `${theme.surfaceBg} ${theme.surfaceBorder}`
                }`}
              >
                <div
                  className={`truncate text-[11px] font-bold uppercase tracking-wider sm:text-xs ${
                    isFocused ? theme.pillText : theme.muted
                  }`}
                >
                  {metric.label}
                </div>

                {isDualScope && branchMetric && batchMetric ? (
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`text-[11px] font-semibold ${theme.muted}`}>Branch</span>
                      <span className={`text-2xl font-extrabold leading-none tracking-tight ${theme.ink}`}>
                        {branchMetric.rank !== null ? branchMetric.rank : "—"}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`text-[11px] font-semibold ${theme.muted}`}>Batch</span>
                      <span className={`text-2xl font-extrabold leading-none tracking-tight ${theme.ink}`}>
                        {batchMetric.rank !== null ? batchMetric.rank : "—"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={`mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl ${theme.ink}`}>
                      {metric.rank !== null ? metric.rank : "—"}
                    </div>
                    <div className={`mt-1.5 truncate text-[11px] font-semibold sm:text-xs ${theme.muted}`}>
                      {metric.percentile_label}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>

        {/* Single compact semester ranks grid showing all visible semesters */}
        {data.show_semesters && primaryScope.semesters.length > 0 ? (
          <section className="mt-5" aria-label="Semester ranks">
            <h2 className={`mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] ${theme.muted}`}>
              Semester Ranks
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {primaryScope.semesters.map((sem) => {
                const batchSem = isDualScope
                  ? data.scopes[1].semesters.find((s) => s.semester_no === sem.semester_no)
                  : null;

                return (
                  <div
                    key={sem.semester_no}
                    className={`rounded-xl border px-3.5 py-3 ${theme.surfaceBg} ${theme.surfaceBorder}`}
                  >
                    <div className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}>
                      {sem.label.replace(/^Semester\s+/i, "Sem ")}
                    </div>

                    {isDualScope && batchSem ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={`text-[11px] font-semibold ${theme.muted}`}>Branch</span>
                          <span className={`text-xl font-extrabold leading-none ${theme.ink}`}>
                            {sem.rank !== null ? sem.rank : "—"}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={`text-[11px] font-semibold ${theme.muted}`}>Batch</span>
                          <span className={`text-xl font-extrabold leading-none ${theme.ink}`}>
                            {batchSem.rank !== null ? batchSem.rank : "—"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <div className={`text-2xl font-extrabold leading-tight ${theme.ink}`}>
                          {sem.rank !== null ? sem.rank : "—"}
                        </div>
                        <div className={`text-[11px] font-semibold ${theme.muted}`}>
                          {sem.percentile_label}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Student identity */}
        <section className={`mt-6 border-t pt-5 ${theme.divider}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className={`text-xl font-bold tracking-tight sm:text-2xl ${theme.ink}`}>
              {displayName}
            </h1>
            {data.student.roll_no ? (
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${theme.surfaceBg} ${theme.surfaceBorder} ${theme.muted}`}
              >
                {data.student.roll_no}
              </span>
            ) : null}
          </div>
          {metaLine ? (
            <p className={`mt-1 text-sm font-semibold ${theme.accent}`}>{metaLine}</p>
          ) : null}
          {data.student.institute_name ? (
            <p className={`mt-1 text-xs leading-5 ${theme.muted}`}>{data.student.institute_name}</p>
          ) : null}
        </section>

        {/* Footer */}
        <footer className={`mt-5 flex items-center justify-between text-[11px] font-semibold ${theme.muted}`}>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            Live ranking
          </span>
          <Link href="/login" className="underline decoration-current/30 underline-offset-4 hover:opacity-80">
            Track yours on Scorlo
          </Link>
        </footer>
      </article>
    </main>
  );
}
