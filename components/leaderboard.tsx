"use client";

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Award, BarChart3, GraduationCap, TrendingUp } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import type { RankingMetricKey, RankingScope, RankingScopeKey, RankingsPayload } from "@/lib/queries/rankings";

const DEFAULT_SCOPE: RankingScopeKey = "branch";

function isScopeKey(value: string | null): value is RankingScopeKey {
  return value === "branch" || value === "batch";
}

function RankCard({
  label, score, rank, totalStudents, percentileLabel, metricKey
}: {
  label: string;
  score: string | null;
  rank: number | null;
  totalStudents: number;
  percentileLabel: string;
  metricKey: RankingMetricKey;
}) {
  const Icon = metricKey === "percentage" ? BarChart3 : metricKey === "cgpa" ? Award : TrendingUp;
  return (
    <article className={`ranking-card ranking-card-${metricKey}`}>
      <div className="ranking-card-header">
        <span className="ranking-icon"><Icon size={19} aria-hidden="true" /></span>
        <h3>{label}</h3>
      </div>
      <div className="ranking-position">{rank !== null ? `#${rank}` : "--"}</div>
      <div className="ranking-card-meta">
        <span>Score <strong>{score ?? "--"}</strong></span>
        <span>{rank !== null ? `of ${totalStudents}` : "Unranked"}</span>
      </div>
      <div className="ranking-percentile"><StatusBadge tone="accent">{percentileLabel}</StatusBadge></div>
    </article>
  );
}

function SemesterRankRow({ label, score, rank, percentileLabel }: {
  label: string;
  score: string | null;
  rank: number | null;
  percentileLabel: string;
}) {
  return (
    <div className="ranking-semester-row">
      <span className="ranking-semester-rank">{rank !== null ? `#${rank}` : "--"}</span>
      <span className="ranking-semester-label">{label}</span>
      <span className="ranking-semester-score">SGPA <strong>{score ?? "--"}</strong></span>
      <StatusBadge tone="accent">{percentileLabel}</StatusBadge>
    </div>
  );
}

export function LeaderboardTabs({
  rankings
}: {
  rankings: RankingsPayload;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawScope = searchParams.get("scope");
  const scopeKey: RankingScopeKey = isScopeKey(rawScope) ? rawScope : DEFAULT_SCOPE;
  const displayedScopeKey = scopeKey;
  const currentScope = rankings.scopes[displayedScopeKey];
  const metricOrder: RankingMetricKey[] = ["percentage", "cgpa", "latest"];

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
      </header>
      <div className="ranking-scope-summary">
        <GraduationCap size={19} aria-hidden="true" />
        <span>{currentScope.summary_label || currentScope.label}</span>
        <span className="ranking-student-count">{currentScope.total_students} students</span>
      </div>
      <section aria-label="My ranks" className="ranking-cards">
        {metricOrder.map((metricKey) => {
          const metric = currentScope.metrics[metricKey];
          return (
            <RankCard
              key={metric.key}
              metricKey={metric.key}
              label={metric.label}
              score={metric.self_score}
              rank={metric.self_rank}
              totalStudents={metric.total_students}
              percentileLabel={metric.percentile_label}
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
                score={semester.self_score}
                rank={semester.self_rank}
                percentileLabel={semester.percentile_label}
              />
            ))}
          </div>
        ) : (
          <p className="ranking-empty">No semester ranks available for this scope.</p>
        )}
      </section>
    </div>
  );
}
