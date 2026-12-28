import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
try {
  const serverOnlyPath = require.resolve("server-only");
  require.cache[serverOnlyPath] = {
    id: serverOnlyPath,
    exports: {},
    filename: serverOnlyPath,
    loaded: true,
    parent: null,
    children: []
  } as any;
} catch {
  // Ignored if server-only is not resolvable
}

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const filepath = resolve(process.cwd(), ".env.local");
  if (!existsSync(filepath)) return;
  const lines = readFileSync(filepath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.trimStart().startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    if (!key || process.env[key] !== undefined) continue;
    let value = line.slice(idx + 1).trim();
    if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnv();

import { getSql } from "@/lib/db";

type SnapshotSubject = {
  code?: string | null;
  name?: string | null;
  type?: string | null;
  internal_marks?: number | string | null;
  external_marks?: number | string | null;
  total_marks?: number | string | null;
  back_paper?: string | null;
  grade?: string | null;
};

type SnapshotSemester = {
  semester_no?: number | string | null;
  even_odd?: string | null;
  total_subjects?: number | string | null;
  theory_subjects?: number | string | null;
  practical_subjects?: number | string | null;
  total_marks_obtained?: number | string | null;
  result_status?: string | null;
  sgpa?: number | string | null;
  date_of_declaration?: string | null;
  subjects?: SnapshotSubject[];
};

type SnapshotSession = {
  session_id?: string | null;
  session_type?: string | null;
  result_summary?: string | null;
  audit_status?: string | null;
  cop_subjects?: string[] | null;
  marks_summary?: {
    obtained?: number | string | null;
    maximum?: number | string | null;
  } | null;
  semesters?: SnapshotSemester[];
};

type SnapshotRow = {
  student_id: number;
  roll_no: string;
  sessions: SnapshotSession[] | null;
};

function parseDeclarationDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // DD-MM-YY -> 20YY-MM-DD
  const shortMatch = trimmed.match(/^(\d{2})-(\d{2})-(\d{2})$/);
  if (shortMatch) {
    const [, dd, mm, yy] = shortMatch;
    const year = Number(yy) >= 70 ? `19${yy}` : `20${yy}`;
    const m = Number(mm);
    const d = Number(dd);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${year}-${mm}-${dd}`;
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const longMatch = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (longMatch) {
    const [, dd, mm, yyyy] = longMatch;
    const m = Number(mm);
    const d = Number(dd);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${yyyy}-${mm}-${dd}`;
    }
  }

  return null;
}

function toIntOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function toNumericOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function main() {
  const sql = getSql();

  console.log("Fetching latest snapshots that have missing semester_results...");
  const missingTargets = (await sql`
    WITH latest_snaps AS (
      SELECT DISTINCT ON (student_id)
        student_id,
        payload_json
      FROM result_snapshots
      ORDER BY student_id, fetched_at DESC, id DESC
    ),
    expected_sems AS (
      SELECT DISTINCT
        ls.student_id,
        TRIM(COALESCE(s->>'session_id', '')) AS session_id,
        TRIM(COALESCE(s->>'session_type', '')) AS session_type,
        (sem->>'semester_no')::int AS semester_no
      FROM latest_snaps ls,
           jsonb_array_elements(COALESCE(ls.payload_json->'sessions', '[]'::jsonb)) AS s,
           jsonb_array_elements(COALESCE(s->'semesters', '[]'::jsonb)) AS sem
      WHERE (sem->>'semester_no') ~ '^[0-9]+$'
    ),
    existing_sems AS (
      SELECT
        rs.student_id,
        TRIM(COALESCE(rs.session_id, '')) AS session_id,
        TRIM(COALESCE(rs.session_type, '')) AS session_type,
        sr.semester_no
      FROM semester_results sr
      JOIN result_sessions rs ON rs.id = sr.result_session_id
    )
    SELECT DISTINCT e.student_id::int AS student_id
    FROM expected_sems e
    LEFT JOIN existing_sems x
      ON x.student_id = e.student_id
     AND x.session_id = e.session_id
     AND x.session_type = e.session_type
     AND x.semester_no = e.semester_no
    WHERE x.semester_no IS NULL
    ORDER BY student_id ASC
  `) as Array<{ student_id: number }>;

  console.log(`Found ${missingTargets.length} students with missing semester_results rows.`);

  let sessionsCreated = 0;
  let semestersInserted = 0;
  let subjectsInserted = 0;

  for (const target of missingTargets) {
    const snapRows = (await sql`
      SELECT
        ls.student_id::int AS student_id,
        st.roll_no,
        ls.payload_json->'sessions' AS sessions
      FROM (
        SELECT DISTINCT ON (student_id)
          student_id,
          payload_json
        FROM result_snapshots
        WHERE student_id = ${target.student_id}
        ORDER BY student_id, fetched_at DESC, id DESC
      ) ls
      JOIN students st ON st.id = ls.student_id
      LIMIT 1
    `) as SnapshotRow[];

    const snap = snapRows[0];
    if (!snap || !Array.isArray(snap.sessions)) continue;

    // Group snapshot sessions by (session_id, session_type) so duplicate BACK sessions
    // (e.g., 2025-26 BACK for Sem 1-2 and 2025-26 BACK for Sem 3-4) merge cleanly
    // under the single result_sessions row without losing any semester_results.
    const groups = new Map<
      string,
      {
        session_id: string;
        session_type: string;
        result_summary: string | null;
        audit_status: string | null;
        marks_obtained: number | null;
        marks_maximum: number | null;
        cop_subjects: Set<string>;
        semesters: SnapshotSemester[];
      }
    >();

    for (const s of snap.sessions) {
      const sessionId = (s.session_id ?? "").trim();
      const sessionType = (s.session_type ?? "").trim();
      if (!sessionId || !sessionType) continue;
      const key = `${sessionId}::${sessionType}`;

      let group = groups.get(key);
      if (!group) {
        group = {
          session_id: sessionId,
          session_type: sessionType,
          result_summary: s.result_summary ?? null,
          audit_status: s.audit_status ?? null,
          marks_obtained: toIntOrNull(s.marks_summary?.obtained),
          marks_maximum: toIntOrNull(s.marks_summary?.maximum),
          cop_subjects: new Set<string>(),
          semesters: []
        };
        groups.set(key, group);
      }

      for (const code of s.cop_subjects ?? []) {
        const norm = (code ?? "").trim().toUpperCase();
        if (norm) group.cop_subjects.add(norm);
      }
      if (Array.isArray(s.semesters)) {
        group.semesters.push(...s.semesters);
      }
    }

    for (const group of groups.values()) {
      const existingSession = (await sql`
        SELECT id::int AS id
        FROM result_sessions
        WHERE student_id = ${snap.student_id}
          AND session_id = ${group.session_id}
          AND session_type = ${group.session_type}
        LIMIT 1
      `) as Array<{ id: number }>;

      let resultSessionId: number;
      if (existingSession[0]) {
        resultSessionId = existingSession[0].id;
      } else {
        const copArr = Array.from(group.cop_subjects);
        const inserted = (await sql`
          INSERT INTO result_sessions (
            student_id,
            session_id,
            session_type,
            result_summary,
            marks_obtained,
            marks_maximum,
            cop_subjects,
            audit_status,
            updated_at
          )
          VALUES (
            ${snap.student_id},
            ${group.session_id},
            ${group.session_type},
            ${group.result_summary},
            ${group.marks_obtained},
            ${group.marks_maximum},
            ${copArr}::varchar[],
            ${group.audit_status},
            NOW()
          )
          RETURNING id::int AS id
        `) as Array<{ id: number }>;
        resultSessionId = inserted[0].id;
        sessionsCreated++;
      }

      for (const sem of group.semesters) {
        const semNo = toIntOrNull(sem.semester_no);
        if (semNo === null) continue;

        const existingSem = (await sql`
          SELECT id::int AS id
          FROM semester_results
          WHERE result_session_id = ${resultSessionId}
            AND semester_no = ${semNo}
          LIMIT 1
        `) as Array<{ id: number }>;

        if (existingSem[0]) continue;

        const declDate = parseDeclarationDate(sem.date_of_declaration);
        const sgpa = toNumericOrNull(sem.sgpa);
        const insertedSem = (await sql`
          INSERT INTO semester_results (
            result_session_id,
            semester_no,
            even_odd,
            total_subjects,
            theory_subjects,
            practical_subjects,
            total_marks_obtained,
            result_status,
            sgpa,
            date_of_declaration,
            updated_at
          )
          VALUES (
            ${resultSessionId},
            ${semNo},
            ${sem.even_odd ?? null},
            ${toIntOrNull(sem.total_subjects)},
            ${toIntOrNull(sem.theory_subjects)},
            ${toIntOrNull(sem.practical_subjects)},
            ${toIntOrNull(sem.total_marks_obtained)},
            ${sem.result_status ?? null},
            ${sgpa},
            ${declDate}::date,
            NOW()
          )
          RETURNING id::int AS id
        `) as Array<{ id: number }>;

        const semesterResultId = insertedSem[0].id;
        semestersInserted++;

        for (const sub of sem.subjects ?? []) {
          await sql`
            INSERT INTO subject_results (
              semester_result_id,
              code,
              name,
              type,
              internal_marks,
              external_marks,
              total_marks,
              back_paper,
              grade,
              updated_at
            )
            VALUES (
              ${semesterResultId},
              ${sub.code ? sub.code.trim() : null},
              ${sub.name ? sub.name.trim() : null},
              ${sub.type ? sub.type.trim() : null},
              ${toIntOrNull(sub.internal_marks)},
              ${toIntOrNull(sub.external_marks)},
              ${toIntOrNull(sub.total_marks)},
              ${sub.back_paper ? sub.back_paper.trim() : null},
              ${sub.grade ? sub.grade.trim() : null},
              NOW()
            )
          `;
          subjectsInserted++;
        }
      }
    }
  }

  await sql.query("TRUNCATE TABLE student_app_snapshot_cache");

  console.log(
    `Restore complete: sessionsCreated=${sessionsCreated}, semestersInserted=${semestersInserted}, subjectsInserted=${subjectsInserted} (dashboard cache cleared)`
  );
}

main().catch((error) => {
  console.error("Repair failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
