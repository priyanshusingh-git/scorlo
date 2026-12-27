import "server-only";

import { randomBytes } from "crypto";
import { cache } from "react";
import { getSql } from "@/lib/db";
import { getRankingsForStudent, type RankingMetricKey, type RankingScopeKey } from "@/lib/queries/rankings";

export type RankingShareTheme = "midnight" | "teal" | "cream" | "obsidian" | "indigo";

export type RankingShareRecord = {
  token: string;
  show_branch: boolean;
  show_batch: boolean;
  focus_metric: RankingMetricKey;
  show_cgpa: boolean;
  show_percentage: boolean;
  show_latest: boolean;
  show_semesters: boolean;
  hidden_semesters: number[];
  theme: RankingShareTheme;
  show_name: boolean;
  show_roll_no: boolean;
  show_institute: boolean;
  show_branch_label: boolean;
  show_batch_label: boolean;
  is_active: boolean;
  updated_at: string;
  revoked_at: string | null;
};

export type RankingShareInput = {
  showBranch: boolean;
  showBatch: boolean;
  focusMetric: RankingMetricKey;
  showCgpa: boolean;
  showPercentage: boolean;
  showLatest: boolean;
  showSemesters: boolean;
  hiddenSemesters: number[];
  theme: RankingShareTheme;
  showName: boolean;
  showRollNo: boolean;
  showInstitute: boolean;
  showBranchLabel: boolean;
  showBatchLabel: boolean;
};

export type PublicScopeRanking = {
  key: RankingScopeKey;
  label: string;
  metrics: Array<{
    key: RankingMetricKey;
    label: string;
    rank: number | null;
    percentile_label: string;
  }>;
  semesters: Array<{
    semester_no: number;
    label: string;
    rank: number | null;
    percentile_label: string;
  }>;
};

export type PublicRankingView = {
  focus_metric: RankingMetricKey;
  theme: RankingShareTheme;
  show_semesters: boolean;
  student: {
    name: string | null;
    roll_no: string | null;
    branch_name: string | null;
    course_name: string | null;
    institute_name: string | null;
    passing_year: number | null;
  };
  scopes: PublicScopeRanking[];
  updated_at: string;
};

type RawShareRow = {
  student_id?: number;
  token: string;
  scope: string;
  show_branch: boolean;
  show_batch: boolean;
  focus_metric: string;
  show_cgpa: boolean;
  show_percentage: boolean;
  show_latest: boolean;
  show_semesters: boolean;
  hidden_semesters: number[] | null;
  theme: string;
  show_name: boolean;
  show_roll_no: boolean;
  show_institute: boolean;
  show_branch_label: boolean;
  show_batch_label: boolean;
  is_active: boolean;
  updated_at: string | Date;
  revoked_at: string | Date | null;
};

type RawStudentRow = {
  name: string | null;
  roll_no: string;
  branch_name: string | null;
  course_name: string | null;
  institute_name: string | null;
  passing_year: number | null;
};

function generateShareToken() {
  return randomBytes(16).toString("base64url");
}

function normalizeMetric(value: string): RankingMetricKey {
  if (value === "percentage" || value === "latest") return value;
  return "cgpa";
}

function normalizeTheme(value: string): RankingShareTheme {
  if (value === "midnight" || value === "teal" || value === "obsidian" || value === "indigo") {
    return value;
  }
  return "cream";
}

function normalizeHiddenSemesters(values: unknown): number[] {
  if (!Array.isArray(values)) return [];
  const unique = new Set<number>();
  for (const v of values) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 20) {
      unique.add(n);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

function resolveFocusMetric(
  requested: RankingMetricKey,
  flags: { showCgpa: boolean; showPercentage: boolean; showLatest: boolean }
): RankingMetricKey {
  if (requested === "cgpa" && flags.showCgpa) return "cgpa";
  if (requested === "percentage" && flags.showPercentage) return "percentage";
  if (requested === "latest" && flags.showLatest) return "latest";
  if (flags.showCgpa) return "cgpa";
  if (flags.showPercentage) return "percentage";
  return "latest";
}

function mapShareRow(row: RawShareRow): RankingShareRecord {
  const showBranch = Boolean(row.show_branch) || !row.show_batch;
  const showBatch = Boolean(row.show_batch);
  const showCgpa = Boolean(row.show_cgpa) || (!row.show_percentage && !row.show_latest);
  const showPercentage = Boolean(row.show_percentage);
  const showLatest = Boolean(row.show_latest);

  return {
    token: row.token,
    show_branch: showBranch,
    show_batch: showBatch,
    focus_metric: resolveFocusMetric(normalizeMetric(row.focus_metric), {
      showCgpa,
      showPercentage,
      showLatest
    }),
    show_cgpa: showCgpa,
    show_percentage: showPercentage,
    show_latest: showLatest,
    show_semesters: Boolean(row.show_semesters),
    hidden_semesters: normalizeHiddenSemesters(row.hidden_semesters),
    theme: normalizeTheme(row.theme),
    show_name: Boolean(row.show_name),
    show_roll_no: Boolean(row.show_roll_no),
    show_institute: Boolean(row.show_institute),
    show_branch_label: row.show_branch_label !== false,
    show_batch_label: row.show_batch_label !== false,
    is_active: Boolean(row.is_active),
    updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
    revoked_at: row.revoked_at
      ? row.revoked_at instanceof Date
        ? row.revoked_at.toISOString()
        : String(row.revoked_at)
      : null
  };
}

export async function getRankingShareByUserId(appUserId: number): Promise<RankingShareRecord | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT
      token,
      scope,
      show_branch,
      show_batch,
      focus_metric,
      show_cgpa,
      show_percentage,
      show_latest,
      show_semesters,
      hidden_semesters,
      theme,
      show_name,
      show_roll_no,
      show_institute,
      show_branch_label,
      show_batch_label,
      is_active,
      updated_at,
      revoked_at
    FROM ranking_share_links
    WHERE app_user_id = ${appUserId}
    LIMIT 1
  `) as RawShareRow[];

  return rows[0] ? mapShareRow(rows[0]) : null;
}

export async function upsertRankingShare(
  appUserId: number,
  studentId: number,
  input: RankingShareInput
): Promise<RankingShareRecord> {
  const sql = getSql();

  const existing = (await sql`
    SELECT student_id::int, token, is_active
    FROM ranking_share_links
    WHERE app_user_id = ${appUserId}
    LIMIT 1
  `) as Array<{ student_id: number; token: string; is_active: boolean }>;

  // Rotate token whenever creating fresh, re-enabling after a revoke, or
  // relinking to a different student so old links never leak another student's data.
  const canReuseToken =
    Boolean(existing[0]?.is_active) &&
    Number(existing[0]?.student_id) === Number(studentId);
  const token = canReuseToken ? existing[0].token : generateShareToken();

  const showBranch = input.showBranch || !input.showBatch;
  const showBatch = input.showBatch;
  const showCgpa = input.showCgpa || (!input.showPercentage && !input.showLatest);
  const showPercentage = input.showPercentage;
  const showLatest = input.showLatest;
  const focusMetric = resolveFocusMetric(input.focusMetric, {
    showCgpa,
    showPercentage,
    showLatest
  });
  const legacyScope: RankingScopeKey = showBranch ? "branch" : "batch";
  const hiddenSemesters = normalizeHiddenSemesters(input.hiddenSemesters);

  const rows = (await sql`
    INSERT INTO ranking_share_links (
      app_user_id,
      student_id,
      token,
      scope,
      show_branch,
      show_batch,
      focus_metric,
      show_cgpa,
      show_percentage,
      show_latest,
      show_semesters,
      hidden_semesters,
      theme,
      show_name,
      show_roll_no,
      show_institute,
      show_branch_label,
      show_batch_label,
      show_scores,
      is_active,
      revoked_at,
      updated_at
    )
    VALUES (
      ${appUserId},
      ${studentId},
      ${token},
      ${legacyScope},
      ${showBranch},
      ${showBatch},
      ${focusMetric},
      ${showCgpa},
      ${showPercentage},
      ${showLatest},
      ${input.showSemesters},
      ${hiddenSemesters}::int[],
      ${input.theme},
      ${input.showName},
      ${input.showRollNo},
      ${input.showInstitute},
      ${input.showBranchLabel},
      ${input.showBatchLabel},
      FALSE,
      TRUE,
      NULL,
      NOW()
    )
    ON CONFLICT (app_user_id)
    DO UPDATE SET
      student_id = EXCLUDED.student_id,
      token = EXCLUDED.token,
      scope = EXCLUDED.scope,
      show_branch = EXCLUDED.show_branch,
      show_batch = EXCLUDED.show_batch,
      focus_metric = EXCLUDED.focus_metric,
      show_cgpa = EXCLUDED.show_cgpa,
      show_percentage = EXCLUDED.show_percentage,
      show_latest = EXCLUDED.show_latest,
      show_semesters = EXCLUDED.show_semesters,
      hidden_semesters = EXCLUDED.hidden_semesters,
      theme = EXCLUDED.theme,
      show_name = EXCLUDED.show_name,
      show_roll_no = EXCLUDED.show_roll_no,
      show_institute = EXCLUDED.show_institute,
      show_branch_label = EXCLUDED.show_branch_label,
      show_batch_label = EXCLUDED.show_batch_label,
      show_scores = FALSE,
      is_active = TRUE,
      revoked_at = NULL,
      updated_at = NOW()
    RETURNING
      token,
      scope,
      show_branch,
      show_batch,
      focus_metric,
      show_cgpa,
      show_percentage,
      show_latest,
      show_semesters,
      hidden_semesters,
      theme,
      show_name,
      show_roll_no,
      show_institute,
      show_branch_label,
      show_batch_label,
      is_active,
      updated_at,
      revoked_at
  `) as RawShareRow[];

  return mapShareRow(rows[0]);
}

export async function revokeRankingShare(appUserId: number): Promise<boolean> {
  const sql = getSql();
  const rows = (await sql`
    UPDATE ranking_share_links
    SET is_active = FALSE, revoked_at = NOW(), updated_at = NOW()
    WHERE app_user_id = ${appUserId}
    RETURNING id::int
  `) as Array<{ id: number }>;

  return rows.length > 0;
}

export const getPublicRankingByToken = cache(async (token: string): Promise<PublicRankingView | null> => {
  if (!/^[A-Za-z0-9_-]{16,32}$/.test(token)) {
    return null;
  }

  const sql = getSql();
  const shareRows = (await sql`
    SELECT
      rsl.student_id::int,
      rsl.token,
      rsl.scope,
      rsl.show_branch,
      rsl.show_batch,
      rsl.focus_metric,
      rsl.show_cgpa,
      rsl.show_percentage,
      rsl.show_latest,
      rsl.show_semesters,
      rsl.hidden_semesters,
      rsl.theme,
      rsl.show_name,
      rsl.show_roll_no,
      rsl.show_institute,
      rsl.show_branch_label,
      rsl.show_batch_label,
      rsl.is_active,
      rsl.updated_at,
      rsl.revoked_at
    FROM ranking_share_links rsl
    LEFT JOIN app_user_access aua ON aua.app_user_id = rsl.app_user_id
    WHERE rsl.token = ${token}
      AND rsl.is_active = TRUE
      AND COALESCE(aua.dashboard_access_enabled, TRUE) = TRUE
    LIMIT 1
  `) as RawShareRow[];

  const rawShare = shareRows[0];
  if (!rawShare || !rawShare.student_id) {
    return null;
  }

  const share = mapShareRow(rawShare);

  const [rawStudentRows, rankings] = await Promise.all([
    sql`
      SELECT
        name,
        roll_no,
        branch_name,
        course_name,
        institute_name,
        passing_year::int
      FROM students
      WHERE id = ${rawShare.student_id}
      LIMIT 1
    `,
    getRankingsForStudent(rawShare.student_id)
  ]);

  const student = (rawStudentRows as RawStudentRow[])[0];
  if (!student || !rankings) {
    return null;
  }

  const enabledScopes: RankingScopeKey[] = [];
  if (share.show_branch) enabledScopes.push("branch");
  if (share.show_batch) enabledScopes.push("batch");
  if (enabledScopes.length === 0) enabledScopes.push("branch");

  const enabledMetrics: RankingMetricKey[] = [];
  if (share.show_percentage) enabledMetrics.push("percentage");
  if (share.show_cgpa) enabledMetrics.push("cgpa");
  if (share.show_latest) enabledMetrics.push("latest");
  if (enabledMetrics.length === 0) enabledMetrics.push("cgpa");

  const hiddenSet = new Set(share.hidden_semesters);
  const primaryAnchorScope = rankings.scopes[enabledScopes[0]];

  const scopes: PublicScopeRanking[] = enabledScopes.map((scopeKey) => {
    const scopeData = rankings.scopes[scopeKey];
    return {
      key: scopeKey,
      label: scopeKey === "branch" ? "Branch Ranking" : "Batch Ranking",
      metrics: enabledMetrics.map((key) => {
        const m = scopeData.metrics[key];
        return {
          key: m.key,
          label: m.label,
          rank: m.self_rank,
          percentile_label: m.percentile_label
        };
      }),
      semesters: share.show_semesters
        ? scopeData.semester_metrics
            .filter((sem) => !hiddenSet.has(sem.semester_no))
            .map((sem) => ({
              semester_no: sem.semester_no,
              label: sem.label,
              rank: sem.self_rank,
              percentile_label: sem.percentile_label
            }))
        : []
    };
  });

  return {
    focus_metric: share.focus_metric,
    theme: share.theme,
    show_semesters: share.show_semesters,
    student: {
      name: share.show_name ? student.name : null,
      roll_no: share.show_roll_no ? student.roll_no : null,
      branch_name: share.show_branch_label ? (primaryAnchorScope.branch_name ?? student.branch_name) : null,
      course_name: share.show_branch_label ? (primaryAnchorScope.course_name ?? student.course_name) : null,
      institute_name: share.show_institute
        ? (primaryAnchorScope.institute_name ?? student.institute_name)
        : null,
      passing_year: share.show_batch_label ? (primaryAnchorScope.passing_year ?? student.passing_year) : null
    },
    scopes,
    updated_at: new Date().toISOString()
  };
});
