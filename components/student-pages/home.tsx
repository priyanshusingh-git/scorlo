import { HeroCard } from "@/components/hero-card";
import { MetricTile } from "@/components/metric-tile";
import { ProgressChart } from "@/components/progress-chart";
import { SectionBlock } from "@/components/section-block";
import { Activity, BookCheck, CircleAlert, GraduationCap, ShieldCheck } from "lucide-react";
import type { StudentAppSnapshot, DashboardPayload } from "@/lib/queries/dashboard";

export function HomePage({ snapshot, fallbackName, pwgCount = 0 }: {
  fallbackName: string;
  pwgCount?: number;
  snapshot: {
    dashboard: Pick<DashboardPayload, "student" | "metrics"> & { semesters: Array<Pick<DashboardPayload["semesters"][number], "semester_no">> };
    home_view: StudentAppSnapshot["home_view"];
  } | null;
}) {
  const dashboard = snapshot?.dashboard ?? null;
  const homeView = snapshot?.home_view ?? null;
  const latestSemester = dashboard?.semesters[0] ?? null;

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
            name={dashboard.student.name ?? fallbackName}
          />

          <section className="student-metrics-grid grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Academic metrics">
            {homeView?.metric_tiles.map((metric) => (
              <MetricTile key={metric.label} metric={metric} />
            ))}
          </section>

          <section className="home-insights-grid" aria-label="Academic standing and progress">
            <article className="home-insight-card">
              <header className="home-insight-header">
                <span className="home-insight-icon"><GraduationCap size={20} aria-hidden="true" /></span>
                <h2>Current standing</h2>
              </header>
              <div className="home-standing-stats">
                <div className="home-standing-status">
                  <span>Latest status</span>
                  <strong>{homeView?.standing.latest_status_label ?? "Unknown"}</strong>
                  <small>{latestSemester ? `Semester ${latestSemester.semester_no}` : "No semester result yet"}</small>
                </div>
                <div>
                  <ShieldCheck size={17} aria-hidden="true" />
                  <span>PWG</span>
                  <strong>{pwgCount}</strong>
                </div>
                <div><CircleAlert size={17} aria-hidden="true" /><span>Active backs</span><strong>{dashboard.metrics.active_backs}</strong></div>
                <div><BookCheck size={17} aria-hidden="true" /><span>Cleared backs</span><strong>{dashboard.metrics.cleared_backs}</strong></div>
              </div>
              <div className="home-standing-best"><span>Best semester</span><strong>{homeView?.standing.best_semester_label ?? "Not available"}</strong></div>
            </article>
            <article className="home-insight-card">
              <header className="home-insight-header">
                <span className="home-insight-icon"><Activity size={20} aria-hidden="true" /></span>
                <h2>Progress</h2>
              </header>
              <ProgressChart chart={homeView?.progress_chart ?? {
                points: [], peak_label: "--", path: "", fill_path: "", coordinates: []
              }} />
            </article>
          </section>
        </>
      )}
    </>
  );
}
