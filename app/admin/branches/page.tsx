import { SectionBlock } from "@/components/section-block";
import { BatchLeaderboardTable } from "@/components/batch-leaderboard-table";
import { BranchAnalyticsControls, BranchLeaderboardViews } from "@/components/branch-analytics-controls";
import { formatBranchLabel } from "@/lib/branch-label";
import { requireAdminSession } from "@/lib/auth/admin";
import {
  type BranchAnalyticsBatchLeaderboardRow,
  getBranchAnalytics
} from "@/lib/queries/branch-analytics";
import { getBranchScopedAccess } from "@/lib/staff-access";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type BatchSummary = {
  total_batches: number;
  top_cgpa_batch: BranchAnalyticsBatchLeaderboardRow | null;
  top_percentage_batch: BranchAnalyticsBatchLeaderboardRow | null;
  top_no_back_batch: BranchAnalyticsBatchLeaderboardRow | null;
  average_students_per_batch: string;
};

function getSingleParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}

function formatMetricValue(value: string | null, suffix = "") {
  return value ? `${value}${suffix}` : "--";
}

function formatBatchLabel(passingYear: number) {
  return `Batch ${passingYear}`;
}

function buildBatchSummary(rows: BranchAnalyticsBatchLeaderboardRow[]): BatchSummary {
  const totalStudents = rows.reduce((sum, row) => sum + row.total_students, 0);

  return {
    total_batches: rows.length,
    top_cgpa_batch: rows.find((row) => row.cgpa_rank === 1) ?? null,
    top_percentage_batch: rows.find((row) => row.percentage_rank === 1) ?? null,
    top_no_back_batch: rows.find((row) => row.no_back_rate_rank === 1) ?? null,
    average_students_per_batch:
      rows.length > 0 ? (totalStudents / rows.length).toFixed(1) : "--"
  };
}

export default async function AdminBranchAnalyticsPage({ searchParams }: PageProps) {
  const admin = await requireAdminSession();
  const params = await searchParams;
  const scopedBranch = getBranchScopedAccess(admin);
  const analytics = await getBranchAnalytics({
    staffType: admin.staff_profile.staff_type,
    scopedBranch,
    institute: getSingleParam(params.institute),
    course: getSingleParam(params.course),
    batch: getSingleParam(params.batch),
    branch: getSingleParam(params.branch)
  });

  const selectedOverview = analytics.selected_branch_overview;
  const isBranchScoped = analytics.peer_leaderboard_hidden;
  const batchSummary = buildBatchSummary(analytics.batch_leaderboard);

  return (
    <div className="admin-branches-page">
      <header className="admin-overview-header branch-page-header">
        <h1>Branches</h1>
        <BranchAnalyticsControls filters={analytics.filters} scoped={isBranchScoped} />
      </header>

      {analytics.empty_state ? (
        <SectionBlock title="No analytics data">
          <p className="text-sm leading-7 text-slate">{analytics.empty_state}</p>
        </SectionBlock>
      ) : null}

      {!analytics.empty_state ? (
        <>
          <BranchLeaderboardViews
            rows={analytics.leaderboard}
            scoped={isBranchScoped}
            scopedRow={selectedOverview}
          />
          {selectedOverview ? (
          <SectionBlock
            title={`Batch overview · ${formatBranchLabel(selectedOverview.branch_name)}`}
          >
            <div className="space-y-3">
              {analytics.batch_leaderboard.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-4">
                  <MetricTile label="Tracked batches" value={String(batchSummary.total_batches)} />
                  <MetricTile
                    label="Top CGPA batch"
                    value={
                      batchSummary.top_cgpa_batch
                        ? `${formatBatchLabel(batchSummary.top_cgpa_batch.passing_year)} • ${formatMetricValue(batchSummary.top_cgpa_batch.average_cgpa)}`
                        : "--"
                    }
                  />
                  <MetricTile
                    label="Top % batch"
                    value={
                      batchSummary.top_percentage_batch
                        ? `${formatBatchLabel(batchSummary.top_percentage_batch.passing_year)} • ${formatMetricValue(batchSummary.top_percentage_batch.average_percentage, "%")}`
                        : "--"
                    }
                  />
                  <MetricTile
                    label="Top no-back batch"
                    value={
                      batchSummary.top_no_back_batch
                        ? `${formatBatchLabel(batchSummary.top_no_back_batch.passing_year)} • ${formatMetricValue(batchSummary.top_no_back_batch.no_back_rate, "%")}`
                        : "--"
                    }
                  />
                  <MetricTile label="Avg students/batch" value={batchSummary.average_students_per_batch} />
                </div>
              ) : null}

              {analytics.batch_leaderboard.length > 0 ? (
                <BatchLeaderboardTable rows={analytics.batch_leaderboard} />
              ) : (
                <div className="rounded-[1.25rem] border border-dashed border-line bg-surface px-4 py-6 text-sm text-slate">
                  No batch-level analytics are available for this branch yet.
                </div>
              )}
            </div>
          </SectionBlock>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="branch-metric-tile">
      <div className="text-[10px] uppercase tracking-[0.12em] text-mist sm:text-[11px] sm:tracking-[0.16em]">
        {label}
      </div>
      <div className="mt-2 text-lg font-semibold text-ink">{value}</div>
    </div>
  );
}
