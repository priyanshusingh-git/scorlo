import "server-only";

import { computeAktuWeightedCgpa, formatMetric, parseNumericMetric } from "@/lib/aktu-metrics";
import { getSql } from "@/lib/db";
import type { RankingMetricKey, RankingsPayload } from "@/lib/queries/rankings";
import { getRankingsForStudent } from "@/lib/queries/rankings";

export type DashboardMetricTile = {
  label: string;
  value: string;
  hint: string;
  tone: "accent" | "success" | "warning" | "danger";
};

export type DashboardProgressPoint = {
  semester: string;
  value: number;
};

export type DashboardProgressChart = {
  points: DashboardProgressPoint[];
  peak_label: string;
  path: string;
  fill_path: string;
  coordinates: Array<{
    semester: string;
    x: number;
    y: number;
  }>;
};

export type DashboardPayload = {
  student: {
    id: number;
    roll_no: string;
    name: string | null;
    branch_name: string | null;
    course_name: string | null;
    institute_name: string | null;
  };
  metrics: {
    latest_sgpa: string | null;
    cgpa: string | null;
    overall_percentage: string | null;
    active_backs: number;
    cleared_backs: number;
  };
  semesters: Array<{
    id: number;
    semester_no: number;
    result_status: string | null;
    sgpa: string | null;
    total_marks_obtained: number | null;
    date_of_declaration: string | null;
    session_id: string | null;
    session_type: string | null;
    marks_maximum: number | null;
    cop_subjects: string[];
    formatted_declaration_date: string;
    status_badge_label: string;
    status_badge_tone: "warning" | "accent" | "success";
    percentage: string | null;
    max_marks: number | null;
    subjects: Array<{
      id: number;
      code: string | null;
      name: string | null;
      internal_marks: number | null;
      external_marks: number | null;
      total_marks: number | null;
      grade: string | null;
      back_paper: string | null;
      type: string | null;
      status_label: string;
      status_class_name: string;
    }>;
  }>;
};

export type StudentAppSnapshot = {
  dashboard: DashboardPayload;
  meta: {
    academic_updated_at: string | null;
    snapshot_updated_at: string | null;
  };
  home_view: {
    hero: {
      summary: string;
      status: string;
      latest_signal_label: string;
      latest_signal_value: string;
      latest_signal_hint: string;
    };
    metric_tiles: DashboardMetricTile[];
    progress_chart: DashboardProgressChart;
    standing: {
      trend_note: string;
      best_semester_label: string;
      latest_status_label: string;
      latest_result_label: string;
      active_backs_tone: "success" | "warning";
      active_backs_label: string;
      cleared_backs_label: string;
    };
  };
  results_view: {
    latest_declaration: string;
    latest_semester_label: string;
    latest_status: string;
    best_semester_label: string;
  };
  rankings: RankingsPayload | null;
  /** Internal cache version — bump SNAPSHOT_VERSION when snapshot shape changes */
  _v?: number;
};

type MetricRow = {
  latest_sgpa: string | null;
  overall_percentage: string | null;
  active_backs: number;
  cleared_backs: number;
};

type SemesterRow = Omit<
  DashboardPayload["semesters"][number],
  "subjects" | "formatted_declaration_date" | "status_badge_label" | "status_badge_tone" | "percentage" | "max_marks"
>;

type SubjectRow = Omit<DashboardPayload["semesters"][number]["subjects"][number], "status_label" | "status_class_name"> & {
  semester_result_id: number;
};

type CacheRow = {
  payload_json: StudentAppSnapshot | DashboardPayload | string;
  updated_at: string;
};

/**
 * Bump this version whenever the shape of `StudentAppSnapshot` changes.
 * Cached blobs that don't match will be treated as a cache miss and rebuilt.
 */
const SNAPSHOT_VERSION = 10;

async function ensureSnapshotCacheTable() {
  // Schema is managed statically via Prisma. No-op to avoid database DDL overhead.
  return Promise.resolve();
}

function parseNumericValue(value: string | null) {
  if (value === null) return null;

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDeclarationDate(value: string | null) {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

function normalizeGrade(grade: string | null | undefined) {
  return (grade ?? "").trim().toUpperCase();
}

function getGraceSubjectCodes(subjects: Array<{ code: string | null; grade: string | null }>) {
  return new Set(
    subjects
      .filter((subject) => normalizeGrade(subject.grade) === "E#" && subject.code)
      .map((subject) => subject.code!.toUpperCase())
  );
}

function getEffectiveCarrySubjects(
  copSubjects: string[],
  subjects: Array<{ code: string | null; grade: string | null }>
) {
  const semesterSubjectCodes = new Set(
    subjects
      .filter((sub) => sub.code)
      .map((sub) => sub.code!.trim().toUpperCase())
  );
  const graceSubjectCodes = getGraceSubjectCodes(subjects);
  const passedSubjectCodes = new Set(
    subjects
      .filter((sub) => {
        if (!sub.code || !sub.grade) return false;
        const g = sub.grade.trim().toUpperCase();
        return g !== "F" && g !== "AB" && g !== "ABSENT" && g !== "WH" && g !== "UFM";
      })
      .map((sub) => sub.code!.trim().toUpperCase())
  );

  return copSubjects.filter((code) => {
    const normalizedCode = code.trim().toUpperCase();
    return (
      semesterSubjectCodes.has(normalizedCode) &&
      !passedSubjectCodes.has(normalizedCode) &&
      !graceSubjectCodes.has(normalizedCode)
    );
  });
}

function getSubjectStatus(
  subject: SubjectRow,
  copSubjects: string[],
  wasFailedPreviously: boolean
) {
  const grade = normalizeGrade(subject.grade);

  if (grade === "E#") {
    return {
      label: "Grace clear",
      className: "text-success"
    };
  }

  const isCarryPaper =
    (subject.code !== null && copSubjects.includes(subject.code.trim().toUpperCase())) ||
    grade === "F" ||
    grade === "AB" ||
    grade === "ABSENT";

  if (isCarryPaper) {
    return {
      label: "Carry paper",
      className: "text-danger"
    };
  }

  if (grade === "WH" || grade === "UFM") {
    return {
      label: "Review",
      className: "text-warning"
    };
  }

  if (wasFailedPreviously) {
    return {
      label: "Cleared",
      className: "text-success"
    };
  }

  return {
    label: "Pass",
    className: "text-success"
  };
}

function getSemesterStatus(semester: {
  result_status: string | null;
  cop_subjects: string[];
  subjects: Array<{ code: string | null; grade: string | null }>;
}) {
  const failedSubjectsCount = semester.subjects.filter((sub) => {
    const g = normalizeGrade(sub.grade);
    return g === "F" || g === "AB" || g === "ABSENT";
  }).length;

  const activeCarryCount = Math.max(
    failedSubjectsCount,
    getEffectiveCarrySubjects(semester.cop_subjects, semester.subjects).length
  );
  const hasGraceClear = semester.subjects.some((subject) => {
    return normalizeGrade(subject.grade) === "E#";
  });
  const rawStatus = (semester.result_status ?? "").trim().toUpperCase();

  if (activeCarryCount > 0) {
    return {
      label: `CP(${activeCarryCount})`,
      tone: "warning" as const
    };
  }

  if (hasGraceClear) {
    return {
      label: "PWG",
      tone: "accent" as const
    };
  }

  if (rawStatus.includes("PASS") || rawStatus.replace(/\s+/g, "").includes("CP(0)")) {
    return {
      label: "Pass",
      tone: "success" as const
    };
  }

  if (rawStatus.includes("CP") || rawStatus.includes("PWG")) {
    return {
      label: "Cleared",
      tone: "success" as const
    };
  }

  return {
    label: semester.result_status ?? "Unknown",
    tone: "accent" as const
  };
}

function buildMetricTiles(dashboard: DashboardPayload): DashboardMetricTile[] {
  const semesterCount = dashboard.semesters.length;
  const bestSemester = getBestSemester(dashboard);

  return [
    {
      label: "CGPA",
      value: dashboard.metrics.cgpa ?? "--",
      hint:
        semesterCount > 0
          ? `AKTU credit-weighted across ${semesterCount} semester${semesterCount === 1 ? "" : "s"}`
          : "Waiting for semester SGPA records",
      tone: "accent"
    },
    {
      label: "Overall %",
      value: dashboard.metrics.overall_percentage ?? "--",
      hint: "Combined academic aggregate based on available results",
      tone: "warning"
    },
    {
      label: "Latest SGPA",
      value: dashboard.metrics.latest_sgpa ?? "--",
      hint:
        dashboard.semesters[0] !== undefined
          ? `Semester ${dashboard.semesters[0].semester_no} result`
          : "No semester result found yet",
      tone: "success"
    },
    {
      label: "Peak SGPA",
      value: bestSemester?.sgpa ?? "--",
      hint: bestSemester ? `Semester ${bestSemester.semester_no} result` : "No semester result found yet",
      tone: "accent"
    }
  ];
}

function buildProgressPoints(dashboard: DashboardPayload): DashboardProgressPoint[] {
  return dashboard.semesters
    .slice()
    .sort((left, right) => left.semester_no - right.semester_no)
    .map((semester) => ({
      semester: `Sem ${semester.semester_no}`,
      value: parseNumericValue(semester.sgpa) ?? 0
    }))
    .filter((point) => point.value > 0);
}

function buildProgressChart(points: DashboardProgressPoint[]): DashboardProgressChart {
  if (points.length === 0) {
    return {
      points: [],
      peak_label: "--",
      path: "",
      fill_path: "",
      coordinates: []
    };
  }

  const max = Math.max(...points.map((point) => point.value));
  const min = Math.min(...points.map((point) => point.value));
  const chartStart = 28;
  const chartEnd = 300;
  const step = points.length === 1 ? 0 : (chartEnd - chartStart) / (points.length - 1);

  const coordinates = points.map((point, index) => {
    const x = chartStart + index * step;
    const range = max - min || 1;
    const normalized = (point.value - min) / range;
    const y = 122 - normalized * 62;
    return { semester: point.semester, x, y };
  });

  const path = coordinates
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");

  return {
    points,
    peak_label: max.toFixed(2),
    path,
    fill_path: `${path} L ${chartEnd} 132 L ${chartStart} 132 Z`,
    coordinates
  };
}

function getBestSemester(dashboard: DashboardPayload) {
  return dashboard.semesters.reduce<DashboardPayload["semesters"][number] | null>((best, semester) => {
    const current = parseNumericValue(semester.sgpa);
    const bestValue = parseNumericValue(best?.sgpa ?? null);

    if (current === null) return best;
    if (bestValue === null || current > bestValue) return semester;
    return best;
  }, null);
}

function getTrendNote(dashboard: DashboardPayload) {
  const points = buildProgressPoints(dashboard);
  if (points.length < 2) {
    return "More semester records are needed before a trend can be inferred.";
  }

  const first = points[0].value;
  const last = points[points.length - 1].value;
  const delta = last - first;

  if (delta >= 0.25) {
    return "The latest SGPA is meaningfully above the first recorded semester.";
  }

  if (delta <= -0.25) {
    return "The latest SGPA sits below the early baseline and needs recovery.";
  }

  return "The SGPA band is mostly steady across the recorded semesters.";
}

function buildHeroView(dashboard: DashboardPayload) {
  const latestSemester = dashboard.semesters[0];
  const activeBacks = dashboard.metrics.active_backs;

  if (dashboard.metrics.overall_percentage) {
    return {
      summary: dashboard.student.institute_name
        ? `${dashboard.student.course_name ?? "AKTU record"} at ${dashboard.student.institute_name}.`
        : "Academic record synced from Neon.",
      latest_signal_label: "Overall percentage",
      latest_signal_value: dashboard.metrics.overall_percentage,
      latest_signal_hint: "Academic aggregate derived from all available results",
      status:
        activeBacks === 0
          ? "No active backs"
          : `${activeBacks} active back${activeBacks === 1 ? "" : "s"}`
    };
  }

  return {
    summary: dashboard.student.institute_name
      ? `${dashboard.student.course_name ?? "AKTU record"} at ${dashboard.student.institute_name}.`
      : "Academic record synced from Neon.",
    latest_signal_label: "Latest SGPA",
    latest_signal_value: dashboard.metrics.latest_sgpa ?? "--",
    latest_signal_hint: latestSemester
      ? `From Semester ${latestSemester.semester_no}`
      : "Waiting for semester records",
    status:
      activeBacks === 0
        ? "No active backs"
        : `${activeBacks} active back${activeBacks === 1 ? "" : "s"}`
  };
}

function buildResultsSummary(dashboard: DashboardPayload) {
  const latestSemester = dashboard.semesters[0];
  const bestSemester = getBestSemester(dashboard);

  return {
    latest_declaration: latestSemester?.date_of_declaration ?? "Declaration date unavailable",
    latest_semester_label: latestSemester ? `Semester ${latestSemester.semester_no}` : "No semester",
    latest_status: latestSemester?.status_badge_label ?? "Unknown",
    best_semester_label: bestSemester ? `Semester ${bestSemester.semester_no}` : "Not available"
  };
}

async function readSnapshotCache(studentId: number) {
  await ensureSnapshotCacheTable();
  const sql = getSql();
  const rows = (await sql`
    SELECT
      c.payload_json,
      c.updated_at::text,
      (
        COALESCE((SELECT MAX(sm.updated_at) FROM student_metrics sm WHERE sm.student_id = c.student_id), '-infinity'::timestamptz) > c.updated_at
        OR COALESCE((SELECT MAX(rs.updated_at) FROM result_sessions rs WHERE rs.student_id = c.student_id), '-infinity'::timestamptz) > c.updated_at
        OR COALESCE((
          SELECT MAX(sres.updated_at)
          FROM semester_results sres
          JOIN result_sessions rs ON rs.id = sres.result_session_id
          WHERE rs.student_id = c.student_id
        ), '-infinity'::timestamptz) > c.updated_at
        OR COALESCE((
          SELECT MAX(sub.updated_at)
          FROM subject_results sub
          JOIN semester_results sres ON sres.id = sub.semester_result_id
          JOIN result_sessions rs ON rs.id = sres.result_session_id
          WHERE rs.student_id = c.student_id
        ), '-infinity'::timestamptz) > c.updated_at
        OR COALESCE((SELECT MAX(sr.updated_at) FROM student_rankings sr WHERE sr.student_id = c.student_id), '-infinity'::timestamptz) > c.updated_at
      ) AS is_stale
    FROM student_app_snapshot_cache c
    WHERE c.student_id = ${studentId}
    LIMIT 1
  `) as Array<CacheRow & { is_stale: boolean }>;

  const row = rows[0] ?? null;
  if (!row || row.is_stale) return null;

  const payload =
    typeof row.payload_json === "string"
      ? (JSON.parse(row.payload_json) as StudentAppSnapshot | DashboardPayload)
      : row.payload_json;

  if (
    payload &&
    typeof payload === "object" &&
    "dashboard" in payload &&
    "home_view" in payload &&
    "results_view" in payload &&
    "rankings" in payload &&
    (payload as StudentAppSnapshot)._v === SNAPSHOT_VERSION
  ) {
    return {
      ...(payload as StudentAppSnapshot),
      meta: {
        ...(payload as StudentAppSnapshot).meta,
        snapshot_updated_at: row.updated_at
      }
    } as StudentAppSnapshot;
  }

  return null;
}

async function writeSnapshotCache(studentId: number, payload: StudentAppSnapshot) {
  await ensureSnapshotCacheTable();
  const sql = getSql();
  const serialized = JSON.stringify({ ...payload, _v: SNAPSHOT_VERSION });

  await sql`
    INSERT INTO student_app_snapshot_cache (
      student_id,
      payload_json,
      updated_at
    )
    VALUES (
      ${studentId},
      ${serialized}::jsonb,
      NOW()
    )
    ON CONFLICT (student_id) DO UPDATE
      SET payload_json = EXCLUDED.payload_json,
          updated_at = NOW()
  `;
}

export async function countDashboardCacheRows() {
  await ensureSnapshotCacheTable();
  const sql = getSql();
  const rows = (await sql`
    SELECT COUNT(*)::int AS total
    FROM student_app_snapshot_cache
  `) as Array<{ total: number }>;

  return rows[0]?.total ?? 0;
}

export async function deleteDashboardCacheForStudent(studentId: number) {
  await ensureSnapshotCacheTable();
  const sql = getSql();
  await sql`
    DELETE FROM student_app_snapshot_cache
    WHERE student_id = ${studentId}
  `;
}

export async function clearAllDashboardCaches() {
  await ensureSnapshotCacheTable();
  const sql = getSql();
  await sql.query("TRUNCATE TABLE student_app_snapshot_cache");
}

async function buildDashboardDataForStudent(studentId: number): Promise<DashboardPayload | null> {
  const sql = getSql();
  const studentRows = (await sql`
    SELECT
      id,
      roll_no,
      name,
      branch_name,
      course_name,
      institute_name
    FROM students
    WHERE id = ${studentId}
    LIMIT 1
  `) as DashboardPayload["student"][];

  const student = studentRows[0] ?? null;
  if (!student) return null;

  const [metricRows, semesters] = await Promise.all([
    sql`
    SELECT
      latest_sgpa::text,
      overall_percentage::text,
      active_backs,
      cleared_backs
    FROM student_metrics
    WHERE student_id = ${studentId}
    LIMIT 1
    `,
    sql`
    WITH ranked_semesters AS (
      SELECT
        sr.id,
        sr.semester_no,
        sr.result_status,
        sr.sgpa::text,
        sr.total_marks_obtained,
        sr.date_of_declaration::text,
        rs.session_id,
        rs.session_type,
        rs.marks_maximum,
        rs.cop_subjects,
        ROW_NUMBER() OVER (
          PARTITION BY sr.semester_no
          ORDER BY
            rs.session_id DESC NULLS LAST,
            CASE WHEN UPPER(COALESCE(rs.session_type, '')) = 'BACK' THEN 1 ELSE 0 END DESC,
            sr.date_of_declaration DESC NULLS LAST,
            sr.id DESC
        ) AS row_no
      FROM semester_results sr
      JOIN result_sessions rs ON rs.id = sr.result_session_id
      WHERE rs.student_id = ${studentId}
    )
    SELECT
      id,
      semester_no,
      result_status,
      sgpa,
      total_marks_obtained,
      date_of_declaration,
      session_id,
      session_type,
      marks_maximum,
      cop_subjects
    FROM ranked_semesters
    WHERE row_no = 1
    ORDER BY semester_no DESC
    `
  ]) as [MetricRow[], SemesterRow[]];

  const semesterIds = new Set(semesters.map((semester) => semester.id));
  const [subjectRows, copSubjectsRows] = await Promise.all([
    semesterIds.size === 0
    ? []
    : sql`
      SELECT
        sub.semester_result_id,
        sub.id,
        sub.code,
        sub.name,
        sub.internal_marks,
        sub.external_marks,
        sub.total_marks,
        sub.grade,
        sub.back_paper,
        sub.type,
        sr.semester_no,
        rs.session_id,
        rs.session_type,
        sr.date_of_declaration::text AS date_of_declaration
      FROM subject_results sub
      JOIN semester_results sr ON sr.id = sub.semester_result_id
      JOIN result_sessions rs ON rs.id = sr.result_session_id
      WHERE rs.student_id = ${studentId}
      ORDER BY sr.semester_no DESC, sub.code ASC
    `,
    semesterIds.size === 0
    ? []
    : sql`
      SELECT sr.semester_no, rs.cop_subjects
      FROM semester_results sr
      JOIN result_sessions rs ON rs.id = sr.result_session_id
      WHERE rs.student_id = ${studentId}
    `
  ]) as [
    Array<
      SubjectRow & {
        semester_no: number;
        type: string | null;
        session_id: string | null;
        session_type: string | null;
        date_of_declaration: string | null;
      }
    >,
    Array<{ semester_no: number; cop_subjects: string[] }>
  ];

  const copSubjectsBySemNo = new Map<number, Set<string>>();
  for (const row of copSubjectsRows) {
    const set = copSubjectsBySemNo.get(row.semester_no) ?? new Set<string>();
    for (const code of row.cop_subjects ?? []) {
      set.add(code.trim().toUpperCase());
    }
    copSubjectsBySemNo.set(row.semester_no, set);
  }

  const subjectsBySemester = new Map<number, DashboardPayload["semesters"][number]["subjects"]>();
  const semesterStats = new Map<number, { max_marks: number | null; percentage: string | null }>();
  
  const subjectsBySemNo = new Map<
    number,
    Array<
      SubjectRow & {
        semester_no: number;
        type: string | null;
        session_id: string | null;
        session_type: string | null;
        date_of_declaration: string | null;
      }
    >
  >();
  for (const subject of subjectRows) {
    const list = subjectsBySemNo.get(subject.semester_no) ?? [];
    list.push(subject);
    subjectsBySemNo.set(subject.semester_no, list);
  }

  for (const semester of semesters) {
    const semNo = semester.semester_no;
    const semSubjects = subjectsBySemNo.get(semNo) ?? [];

    // Canonical chronological order:
    // latest session_id DESC, BACK over REGULAR, latest declaration date DESC, id DESC
    const sorted = [...semSubjects].sort((a, b) => {
      const sessionA = a.session_id ?? "";
      const sessionB = b.session_id ?? "";
      if (sessionA !== sessionB) return sessionB.localeCompare(sessionA);

      const backA = (a.session_type ?? "").trim().toUpperCase() === "BACK" ? 1 : 0;
      const backB = (b.session_type ?? "").trim().toUpperCase() === "BACK" ? 1 : 0;
      if (backA !== backB) return backB - backA;

      const dateA = a.date_of_declaration ?? "";
      const dateB = b.date_of_declaration ?? "";
      if (dateA !== dateB) return dateB.localeCompare(dateA);

      return b.semester_result_id - a.semester_result_id;
    });

    const uniqueSubjects: Array<SubjectRow & { semester_no: number; type: string | null }> = [];
    const seenCodes = new Set<string>();
    for (const sub of sorted) {
      if (!sub.code) continue;
      const normalizedCode = sub.code.trim().toUpperCase();
      if (seenCodes.has(normalizedCode)) continue;
      seenCodes.add(normalizedCode);
      uniqueSubjects.push(sub);
    }

    const typeOrder = { Theory: 1, Practical: 2 };
    uniqueSubjects.sort((a, b) => {
      const typeA = a.type ?? "Other";
      const typeB = b.type ?? "Other";
      const orderA = typeOrder[typeA as keyof typeof typeOrder] ?? 3;
      const orderB = typeOrder[typeB as keyof typeof typeOrder] ?? 3;

      if (orderA !== orderB) {
        return orderA - orderB;
      }
      return (a.code ?? "").localeCompare(b.code ?? "");
    });

    const allCopSubjects = Array.from(copSubjectsBySemNo.get(semNo) ?? new Set<string>());

    const effectiveCarrySubjects = getEffectiveCarrySubjects(
      allCopSubjects,
      uniqueSubjects.map((sub) => ({ code: sub.code, grade: sub.grade }))
    );

    const compiledSubjects = uniqueSubjects.map((sub) => {
      const wasFailedPreviously = semSubjects.some((item) => {
        if (!item.code || item.code.trim().toUpperCase() !== sub.code?.trim().toUpperCase()) {
          return false;
        }
        const g = normalizeGrade(item.grade);
        return g === "F" || g === "AB" || g === "ABSENT";
      });

      const subjectStatus = getSubjectStatus(sub, effectiveCarrySubjects, wasFailedPreviously);
      return {
        id: sub.id,
        code: sub.code,
        name: sub.name,
        internal_marks: sub.internal_marks,
        external_marks: sub.external_marks,
        total_marks: sub.total_marks,
        grade: sub.grade,
        back_paper: sub.back_paper,
        type: sub.type,
        status_label: subjectStatus.label,
        status_class_name: subjectStatus.className
      };
    });

    subjectsBySemester.set(semester.id, compiledSubjects);

    const creditSubjects = uniqueSubjects.filter((sub) => {
      if (!sub.type) return false;
      const t = sub.type.trim();
      return t === "Theory" || t === "Practical";
    });
    const nonBvaCreditSubjects = creditSubjects.filter(
      (sub) => !(sub.code ?? "").trim().toUpperCase().startsWith("BVA")
    );
    const excludeBva =
      creditSubjects.length > nonBvaCreditSubjects.length &&
      semester.marks_maximum !== null &&
      semester.marks_maximum % 200 === 100 &&
      semester.total_marks_obtained !== null &&
      semester.total_marks_obtained <= nonBvaCreditSubjects.length * 100;
    const effectiveCreditCount = excludeBva ? nonBvaCreditSubjects.length : creditSubjects.length;
    const semesterMaxMarks = effectiveCreditCount > 0 ? effectiveCreditCount * 100 : null;
    const percentage =
      semester.total_marks_obtained !== null && semesterMaxMarks !== null && semesterMaxMarks > 0
        ? ((semester.total_marks_obtained / semesterMaxMarks) * 100).toFixed(2)
        : null;

    semesterStats.set(semester.id, { max_marks: semesterMaxMarks, percentage });
  }

  const latestSgpa =
    parseNumericMetric(metricRows[0]?.latest_sgpa ?? null) ??
    parseNumericMetric(semesters[0]?.sgpa ?? null);
  const cgpa = computeAktuWeightedCgpa(semesters);

  const enrichedSemesters = semesters.map((semester) => {
    const subjects = subjectsBySemester.get(semester.id) ?? [];
    const semesterStatus = getSemesterStatus({
      result_status: semester.result_status,
      cop_subjects: semester.cop_subjects,
      subjects
    });

    const stats = semesterStats.get(semester.id) ?? { max_marks: null, percentage: null };

    return {
      ...semester,
      formatted_declaration_date: formatDeclarationDate(semester.date_of_declaration),
      status_badge_label: semesterStatus.label,
      status_badge_tone: semesterStatus.tone,
      percentage: stats.percentage,
      max_marks: stats.max_marks,
      subjects
    };
  });

  return {
    student,
    metrics: {
      latest_sgpa: formatMetric(latestSgpa),
      cgpa: formatMetric(cgpa),
      overall_percentage: metricRows[0]?.overall_percentage ?? null,
      active_backs: metricRows[0]?.active_backs ?? 0,
      cleared_backs: metricRows[0]?.cleared_backs ?? 0
    },
    semesters: enrichedSemesters
  };
}

async function getAcademicUpdatedAt(studentId: number) {
  const sql = getSql();
  const rows = (await sql`
    SELECT
      s.updated_at::text AS student_updated_at,
      sm.updated_at::text AS metrics_updated_at,
      rs_latest.updated_at::text AS results_updated_at,
      sem_latest.updated_at::text AS semesters_updated_at,
      sub_latest.updated_at::text AS subjects_updated_at
    FROM students s
    LEFT JOIN student_metrics sm ON sm.student_id = s.id
    LEFT JOIN LATERAL (
      SELECT MAX(updated_at) AS updated_at
      FROM result_sessions
      WHERE student_id = ${studentId}
    ) rs_latest ON TRUE
    LEFT JOIN LATERAL (
      SELECT MAX(sr.updated_at) AS updated_at
      FROM semester_results sr
      JOIN result_sessions rs ON rs.id = sr.result_session_id
      WHERE rs.student_id = ${studentId}
    ) sem_latest ON TRUE
    LEFT JOIN LATERAL (
      SELECT MAX(sub.updated_at) AS updated_at
      FROM subject_results sub
      JOIN semester_results sr ON sr.id = sub.semester_result_id
      JOIN result_sessions rs ON rs.id = sr.result_session_id
      WHERE rs.student_id = ${studentId}
    ) sub_latest ON TRUE
    WHERE s.id = ${studentId}
    LIMIT 1
  `) as Array<{
    student_updated_at: string | null;
    metrics_updated_at: string | null;
    results_updated_at: string | null;
    semesters_updated_at: string | null;
    subjects_updated_at: string | null;
  }>;

  const values = [
    rows[0]?.student_updated_at ?? null,
    rows[0]?.metrics_updated_at ?? null,
    rows[0]?.results_updated_at ?? null,
    rows[0]?.semesters_updated_at ?? null,
    rows[0]?.subjects_updated_at ?? null
  ]
    .map((value) => (value ? new Date(value) : null))
    .filter((value): value is Date => value !== null && !Number.isNaN(value.getTime()))
    .sort((left, right) => right.getTime() - left.getTime());

  return values[0]?.toISOString() ?? null;
}

function buildHomeView(dashboard: DashboardPayload) {
  const progressPoints = buildProgressPoints(dashboard);
  const bestSemester = getBestSemester(dashboard);
  const latestSemester = dashboard.semesters[0] ?? null;
  const hero = buildHeroView(dashboard);

  return {
    hero,
    metric_tiles: buildMetricTiles(dashboard),
    progress_chart: buildProgressChart(progressPoints),
    standing: {
      trend_note: getTrendNote(dashboard),
      best_semester_label: bestSemester ? `Semester ${bestSemester.semester_no}` : "Not available",
      latest_status_label: latestSemester?.status_badge_label ?? "Unknown",
      latest_result_label: latestSemester
        ? `Latest result: Semester ${latestSemester.semester_no}`
        : "No semester result yet",
      active_backs_tone: dashboard.metrics.active_backs === 0 ? ("success" as const) : ("warning" as const),
      active_backs_label: `Active backs: ${dashboard.metrics.active_backs}`,
      cleared_backs_label: `Cleared backs: ${dashboard.metrics.cleared_backs}`
    }
  };
}

async function buildStudentAppSnapshot(studentId: number): Promise<StudentAppSnapshot | null> {
  const dashboard = await buildDashboardDataForStudent(studentId);
  if (!dashboard) return null;
  const builtAt = new Date().toISOString();
  const [academicUpdatedAt, rankings] = await Promise.all([
    getAcademicUpdatedAt(studentId),
    getRankingsForStudent(studentId)
  ]);

  return {
    dashboard,
    meta: {
      academic_updated_at: academicUpdatedAt,
      snapshot_updated_at: builtAt
    },
    home_view: buildHomeView(dashboard),
    results_view: buildResultsSummary(dashboard),
    rankings
  };
}

export async function rebuildDashboardCacheForStudent(studentId: number) {
  const payload = await buildStudentAppSnapshot(studentId);

  if (!payload) {
    await deleteDashboardCacheForStudent(studentId);
    return null;
  }

  await writeSnapshotCache(studentId, payload);
  return payload;
}

export async function refreshDashboardCacheForStudent(studentId: number) {
  return rebuildDashboardCacheForStudent(studentId);
}

async function getLinkedStudentIds(options?: { passingYear?: number }) {
  await ensureSnapshotCacheTable();
  const sql = getSql();
  if (options?.passingYear !== undefined) {
    const linkedRows = (await sql`
      SELECT DISTINCT sl.student_id::int AS student_id
      FROM student_links sl
      JOIN students s ON s.id = sl.student_id
      WHERE sl.status = 'linked'
        AND sl.student_id IS NOT NULL
        AND s.passing_year = ${options.passingYear}
      ORDER BY sl.student_id ASC
    `) as Array<{ student_id: number }>;

    return linkedRows.map((row) => row.student_id);
  }

  const linkedRows = (await sql`
    SELECT DISTINCT student_id::int AS student_id
    FROM student_links
    WHERE status = 'linked'
      AND student_id IS NOT NULL
    ORDER BY student_id ASC
  `) as Array<{ student_id: number }>;

  return linkedRows.map((row) => row.student_id);
}

async function rebuildDashboardCachesForStudentIds(
  studentIds: number[],
  options?: { clearExisting?: boolean }
) {
  if (options?.clearExisting) {
    await clearAllDashboardCaches();
  }

  let rebuilt = 0;
  for (const studentId of studentIds) {
    const payload = await rebuildDashboardCacheForStudent(studentId);
    if (payload) rebuilt += 1;
  }

  return {
    rebuiltStudents: rebuilt,
    linkedStudents: studentIds.length
  };
}

export async function rebuildDashboardCachesForLinkedStudents() {
  const studentIds = await getLinkedStudentIds();
  return rebuildDashboardCachesForStudentIds(studentIds, { clearExisting: true });
}

export async function rebuildDashboardCachesForPassingYear(passingYear: number) {
  const studentIds = await getLinkedStudentIds({ passingYear });
  return rebuildDashboardCachesForStudentIds(studentIds);
}

export async function refreshDashboardCachesForLinkedStudents() {
  return rebuildDashboardCachesForLinkedStudents();
}

export async function getStudentAppSnapshot(studentId: number): Promise<StudentAppSnapshot | null> {
  const cached = await readSnapshotCache(studentId);
  if (cached) {
    return cached;
  }

  const snapshot = await buildStudentAppSnapshot(studentId);
  if (snapshot) {
    await writeSnapshotCache(studentId, snapshot);
  }
  return snapshot;
}

export async function getDashboardForStudent(studentId: number): Promise<DashboardPayload | null> {
  const snapshot = await getStudentAppSnapshot(studentId);
  return snapshot?.dashboard ?? null;
}

export async function getRankingsSnapshotForStudent(studentId: number): Promise<RankingsPayload | null> {
  const snapshot = await getStudentAppSnapshot(studentId);
  return snapshot?.rankings ?? null;
}
