"use client";

import { useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { StatusBadge } from "@/components/status-badge";
import { ShareRankingDialog } from "@/components/share-ranking-dialog";
import { Award, BarChart3, Share2, TrendingUp } from "lucide-react";
import type { RankingMetricKey, RankingScopeKey, RankingsPayload } from "@/lib/queries/rankings";
import type { ShareCardStudentInfo } from "@/lib/ranking-card-canvas";

const DEFAULT_SCOPE: RankingScopeKey = "branch";

function isScopeKey(value: string | null): value is RankingScopeKey {
  return value === "branch" || value === "batch";
}

function RankCard({
  label, rank, metricKey, topLabel, score
}: {
  label: string;
  rank: number | null;
  metricKey: RankingMetricKey;
  topLabel: string;
  score: string | null;
}) {
  const Icon = metricKey === "percentage" ? BarChart3 : metricKey === "cgpa" ? Award : TrendingUp;
  return (
    <article className={`ranking-card ranking-card-${metricKey}`}>
      <div className="ranking-card-header">
        <span className="ranking-icon"><Icon size={19} aria-hidden="true" /></span>
        <h3>{label}</h3>
      </div>
      <div className="ranking-position" aria-label={rank === null ? "Unranked" : `Rank ${rank}`}>{rank ?? "—"}</div>
      <div className="ranking-card-footer">
        {score !== null ? <span className="ranking-sgpa">
          {metricKey === "percentage" ? "Percentage" : metricKey === "cgpa" ? "CGPA" : "SGPA"} <strong>{score}</strong>
        </span> : null}
        <StatusBadge tone="accent">{topLabel}</StatusBadge>
      </div>
    </article>
  );
}

function SemesterRankRow({ label, rank, sgpa, topLabel }: {
  label: string; rank: number | null; sgpa: string | null; topLabel: string;
}) {
  return <div className="ranking-semester-row">
    <span className="ranking-semester-rank" aria-label={rank === null ? "Unranked" : `Rank ${rank}`}>{rank ?? "—"}</span>
    <div className="ranking-semester-details">
      <div className="ranking-semester-line">
        <span className="ranking-semester-label">{label}</span>
        <StatusBadge tone="accent">{topLabel}</StatusBadge>
      </div>
      <span className="ranking-semester-score">SGPA <strong>{sgpa ?? "—"}</strong></span>
    </div>
  </div>;
}

export function LeaderboardTabs({
  rankings,
  student = null
}: {
  rankings: RankingsPayload;
  student?: ShareCardStudentInfo | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawScope = searchParams.get("scope");
  const scopeKey: RankingScopeKey = isScopeKey(rawScope) ? rawScope : DEFAULT_SCOPE;
  const displayedScopeKey = scopeKey;
  const currentScope = rankings.scopes[displayedScopeKey];
  const metricOrder: RankingMetricKey[] = ["percentage", "cgpa", "latest"];
  const [shareOpen, setShareOpen] = useState(false);

  const updateSearchParam = useMemo(
    () => (value: string) => {
      const nextParams = new URLSearchParams(searchParams.toString());

      if (value === DEFAULT_SCOPE) {
        nextParams.delete("scope");
      } else {
        nextParams.set("scope", value);
      }

      const nextQuery = nextParams.toString();
      const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;

      // Both scopes are already present. Next.js integrates native history
      // updates with useSearchParams without requesting a new server render.
      window.history.replaceState(null, "", nextUrl);
    },
    [pathname, searchParams]
  );

  return (
    <div className="student-rankings">
      <header className="ranking-page-header">
        <h1>Rankings</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong bg-elevated text-ink transition hover:bg-surface-muted"
            aria-label="Share ranking card"
            title="Share ranking card"
          >
            <Share2 className="h-4 w-4 text-accent" aria-hidden="true" />
          </button>
          <div className="ranking-scope-tabs" role="group" aria-label="Ranking scope">
            {(["branch", "batch"] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                aria-pressed={displayedScopeKey === scope}
                onClick={() => {
                  if (scope === displayedScopeKey) return;
                  updateSearchParam(scope);
                }}
              >
                {scope === "branch" ? "Branch" : "Batch"}
              </button>
            ))}
          </div>
        </div>
      </header>
      <section aria-label="My ranks" className="ranking-cards">
        {metricOrder.map((metricKey) => {
          const metric = currentScope.metrics[metricKey];
          return (
            <RankCard
              key={metric.key}
              metricKey={metric.key}
              label={metric.label}
              rank={metric.self_rank}
              topLabel={metric.percentile_label}
              score={metric.self_score}
            />
          );
        })}
      </section>
      <section className="ranking-semesters">
        <h2>Semester ranks</h2>
        {currentScope.semester_metrics.length > 0 ? (
          <div className="ranking-semester-list">
            {currentScope.semester_metrics.map((semester) => (
              <SemesterRankRow
                key={semester.semester_no}
                label={semester.label}
                rank={semester.self_rank}
                sgpa={semester.self_score}
                topLabel={semester.percentile_label}
              />
            ))}
          </div>
        ) : (
          <p className="ranking-empty">No semester ranks available for this scope.</p>
        )}
      </section>
      <ShareRankingDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        rankings={rankings}
        student={student}
        initialScope={displayedScopeKey}
      />
    </div>
  );
}
