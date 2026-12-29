-- Canonical backlog calculation for all students.
-- Rules:
--   1. Deduplicate subject attempts by (student_id, semester_no, UPPER(TRIM(code)))
--      using chronological order:
--        session_id DESC, BACK over REGULAR, date_of_declaration DESC, semester_result_id DESC, id DESC
--   2. A subject attempt is FAILING iff UPPER(TRIM(grade)) IN ('F', 'AB', 'ABSENT').
--   3. Grace pass ('E#') and all passing grades ('E', 'D', 'C', 'B', 'B+', 'A', 'A+') are NOT active backs.
--   4. active_backs  = count of distinct (semester_no, subject_code) whose latest attempt is FAILING.
--   5. cleared_backs = count of distinct (semester_no, subject_code) that had at least one prior
--                      FAILING attempt ('F', 'AB', 'ABSENT') whose latest attempt is now PASSING /
--                      grace-cleared (NOT FAILING). Direct 'E#' grace passes with no prior failing
--                      attempt are PWG only and NOT counted as backs.

WITH all_attempts AS (
  SELECT
    rs.student_id,
    sr.semester_no,
    sr.id AS semester_result_id,
    sub.id AS subject_result_id,
    UPPER(TRIM(sub.code)) AS subject_code,
    UPPER(TRIM(COALESCE(sub.grade, ''))) AS grade,
    rs.session_id,
    CASE WHEN UPPER(COALESCE(rs.session_type, '')) = 'BACK' THEN 1 ELSE 0 END AS is_back,
    sr.date_of_declaration
  FROM subject_results sub
  JOIN semester_results sr ON sr.id = sub.semester_result_id
  JOIN result_sessions rs ON rs.id = sr.result_session_id
  WHERE sub.code IS NOT NULL
    AND TRIM(sub.code) <> ''
),
ranked_attempts AS (
  SELECT
    student_id,
    semester_no,
    subject_code,
    grade,
    ROW_NUMBER() OVER (
      PARTITION BY student_id, semester_no, subject_code
      ORDER BY
        session_id DESC NULLS LAST,
        is_back DESC,
        date_of_declaration DESC NULLS LAST,
        semester_result_id DESC,
        subject_result_id DESC
    ) AS rn
  FROM all_attempts
),
latest_attempts AS (
  SELECT
    student_id,
    semester_no,
    subject_code,
    grade,
    (grade IN ('F', 'AB', 'ABSENT')) AS is_failing
  FROM ranked_attempts
  WHERE rn = 1
),
historical_backs_from_grades AS (
  SELECT DISTINCT
    student_id,
    semester_no,
    subject_code
  FROM all_attempts
  WHERE grade IN ('F', 'AB', 'ABSENT')
),
historical_backs_from_cop AS (
  SELECT DISTINCT
    rs.student_id,
    sr.semester_no,
    UPPER(TRIM(carry.subject_code)) AS subject_code
  FROM semester_results sr
  JOIN result_sessions rs ON rs.id = sr.result_session_id
  CROSS JOIN LATERAL UNNEST(rs.cop_subjects) AS carry(subject_code)
  WHERE TRIM(COALESCE(carry.subject_code, '')) <> ''
    AND EXISTS (
      SELECT 1
      FROM subject_results sub
      WHERE sub.semester_result_id = sr.id
        AND sub.code IS NOT NULL
        AND UPPER(TRIM(sub.code)) = UPPER(TRIM(carry.subject_code))
    )
),
historical_backs AS (
  SELECT student_id, semester_no, subject_code FROM historical_backs_from_grades
),
active_counts AS (
  SELECT
    student_id,
    COUNT(*)::int AS active_backs
  FROM latest_attempts
  WHERE is_failing
  GROUP BY student_id
),
cleared_counts AS (
  SELECT
    hb.student_id,
    COUNT(*)::int AS cleared_backs
  FROM historical_backs hb
  JOIN latest_attempts la
    ON la.student_id = hb.student_id
   AND la.semester_no = hb.semester_no
   AND la.subject_code = hb.subject_code
  WHERE NOT la.is_failing
    AND la.grade <> ''
    AND la.grade NOT IN ('WH', 'UFM')
  GROUP BY hb.student_id
),
backlog_counts AS (
  SELECT
    s.id AS student_id,
    COALESCE(ac.active_backs, 0) AS active_backs,
    COALESCE(cc.cleared_backs, 0) AS cleared_backs
  FROM students s
  LEFT JOIN active_counts ac ON ac.student_id = s.id
  LEFT JOIN cleared_counts cc ON cc.student_id = s.id
),
updated AS (
  UPDATE student_metrics sm
  SET
    active_backs = bc.active_backs,
    cleared_backs = bc.cleared_backs,
    updated_at = NOW()
  FROM backlog_counts bc
  WHERE sm.student_id = bc.student_id
    AND (
      sm.active_backs IS DISTINCT FROM bc.active_backs OR
      sm.cleared_backs IS DISTINCT FROM bc.cleared_backs
    )
  RETURNING sm.student_id
)
SELECT COUNT(*)::int AS updated_rows
FROM updated;

-- Invalidate cached student dashboards so updated backlog counts appear immediately.
TRUNCATE TABLE student_app_snapshot_cache;
