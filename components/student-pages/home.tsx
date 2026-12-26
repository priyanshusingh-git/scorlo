"use client";

import { ClientRedirect } from "@/components/client-redirect";
import { HeroCard } from "@/components/hero-card";
import { MetricTile } from "@/components/metric-tile";
import { ProgressChart } from "@/components/progress-chart";
import { SectionBlock } from "@/components/section-block";
import { StatusBadge } from "@/components/status-badge";
import type { StudentAppSnapshot, DashboardPayload } from "@/lib/queries/dashboard";
import { useStudentShell } from "@/components/student-shell-provider";

export function HomePage({ snapshot }: { snapshot: {
  dashboard: Pick<DashboardPayload, "student" | "metrics"> & { semesters: Array<Pick<DashboardPayload["semesters"][number], "semester_no">> };
  home_view: StudentAppSnapshot["home_view"];
} | null }) {
  const { user, link } = useStudentShell();
  const needsLink = !link;
  const isPending = link?.status === "pending_data" || link?.status === "rejected";
  const dashboard = snapshot?.dashboard ?? null;
  const homeView = snapshot?.home_view ?? null;
  const latestSemester = dashboard?.semesters[0] ?? null;

  if (needsLink || isPending) {
    return <ClientRedirect href="/profile" />;
  }

  return (
    <>
      {!dashboard ? (
        <SectionBlock title="Academic record unavailable">
          <p className="text-sm leading-7 text-slate">
            Try refreshing once. If the issue persists, check again in a moment.
          </p>
        </SectionBlock>
      ) : (
        <>
          <HeroCard
            name={dashboard.student.name ?? user.email ?? "Student"}
          />

          <section className="student-metrics-grid grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Academic metrics">
            {homeView?.metric_tiles.map((metric) => (
              <MetricTile key={metric.label} metric={metric} />
            ))}
          </section>

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.35fr)]">
            <SectionBlock
              title="Current standing"
              description="Your latest academic status."
              className="h-full"
            >
              <div className="flex flex-wrap gap-2">
                <StatusBadge tone={homeView?.standing.active_backs_tone ?? "warning"}>
                  {homeView?.standing.active_backs_label ?? `Active backs: ${dashboard.metrics.active_backs}`}
                </StatusBadge>
                <StatusBadge tone="accent">
                  {homeView?.standing.cleared_backs_label ?? `Cleared backs: ${dashboard.metrics.cleared_backs}`}
                </StatusBadge>
                <StatusBadge tone="info">
                  {homeView?.standing.latest_result_label ??
                    (latestSemester
                      ? `Latest result: Semester ${latestSemester.semester_no}`
                      : "No semester result yet")}
                </StatusBadge>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="surface-2 rounded-[1.35rem] border border-line px-4 py-4">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-mist">Best semester</div>
                  <div className="mt-2 text-lg font-semibold text-ink">
                    {homeView?.standing.best_semester_label ?? "Not available"}
                  </div>
                </div>
                <div className="surface-2 rounded-[1.35rem] border border-line px-4 py-4">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-mist">Latest status</div>
                  <div className="mt-2 text-lg font-semibold text-ink">
                    {homeView?.standing.latest_status_label ?? "Unknown"}
                  </div>
                </div>
              </div>
            </SectionBlock>

            <SectionBlock title="Progress" description="Semester performance over time.">
              <ProgressChart
                chart={
                  homeView?.progress_chart ?? {
                    points: [],
                    peak_label: "--",
                    path: "",
                    fill_path: "",
                    coordinates: []
                  }
                }
              />
            </SectionBlock>
          </section>
        </>
      )}
    </>
  );
}
