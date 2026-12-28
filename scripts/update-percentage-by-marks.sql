-- Update overall_percentage in student_metrics using ONLY the LATEST attempt per semester.
-- Rules:
--   1. Deduplicate semester_results by (student_id, semester_no) using chronological order:
--        session_id DESC, BACK over REGULAR, date_of_declaration DESC, semester_result_id DESC
--   2. Per semester, compute max marks from Theory + Practical subjects (* 100).
--      For non-credit BVA* subjects, include them in max marks ONLY when the stored
--      total_marks_obtained includes BVA* marks (avoids inflating or deflating %).
--   3. overall_percentage = ROUND((SUM(latest total_marks_obtained) / SUM(latest max_marks)) * 100, 2)

WITH ranked_semesters AS (
  SELECT
    rs.student_id,
    sr.id AS semester_result_id,
    sr.semester_no,
    sr.total_marks_obtained,
    ROW_NUMBER() OVER (
      PARTITION BY rs.student_id, sr.semester_no
      ORDER BY
        rs.session_id DESC NULLS LAST,
        CASE WHEN UPPER(COALESCE(rs.session_type, '')) = 'BACK' THEN 1 ELSE 0 END DESC,
        sr.date_of_declaration DESC NULLS LAST,
        sr.id DESC
    ) AS rn
  FROM semester_results sr
  JOIN result_sessions rs ON rs.id = sr.result_session_id
  WHERE sr.total_marks_obtained IS NOT NULL
),
semester_max AS (
  SELECT
    sub.semester_result_id,
    COUNT(*) FILTER (
      WHERE LOWER(COALESCE(sub.type, '')) IN ('theory', 'practical')
        AND UPPER(COALESCE(sub.code, '')) NOT LIKE 'BVA%'
    )::int AS non_bva_count,
    COUNT(*) FILTER (
      WHERE LOWER(COALESCE(sub.type, '')) IN ('theory', 'practical')
    )::int AS all_tp_count,
    COALESCE(SUM(
      CASE
        WHEN LOWER(COALESCE(sub.type, '')) IN ('theory', 'practical')
          AND UPPER(COALESCE(sub.code, '')) LIKE 'BVA%'
        THEN COALESCE(sub.total_marks, 0)
        ELSE 0
      END
    ), 0)::int AS bva_marks
  FROM subject_results sub
  GROUP BY sub.semester_result_id
),
latest_with_max AS (
  SELECT
    r.student_id,
    r.total_marks_obtained,
    CASE
      WHEN m.all_tp_count > m.non_bva_count
        AND r.total_marks_obtained <= (m.non_bva_count * 100)
        AND r.total_marks_obtained >= m.bva_marks
        AND (
          -- Check if stored total excludes BVA* (e.g. AKTU back-paper display)
          EXISTS (
            SELECT 1
            FROM semester_results sr0
            JOIN result_sessions rs0 ON rs0.id = sr0.result_session_id
            WHERE sr0.id = r.semester_result_id
              AND rs0.marks_maximum IS NOT NULL
              AND rs0.marks_maximum % 200 = 100
          )
        )
      THEN m.non_bva_count * 100
      ELSE m.all_tp_count * 100
    END AS semester_max_marks
  FROM ranked_semesters r
  JOIN semester_max m ON m.semester_result_id = r.semester_result_id
  WHERE r.rn = 1
),
calculated AS (
  SELECT
    student_id,
    ROUND((SUM(total_marks_obtained)::numeric / NULLIF(SUM(semester_max_marks), 0)) * 100, 2) AS calculated_percentage
  FROM latest_with_max
  GROUP BY student_id
)
UPDATE student_metrics sm
SET
  overall_percentage = c.calculated_percentage,
  updated_at = NOW()
FROM calculated c
WHERE sm.student_id = c.student_id
  AND sm.overall_percentage IS DISTINCT FROM c.calculated_percentage;

-- Invalidate cached student dashboards so updated percentages appear immediately.
TRUNCATE TABLE student_app_snapshot_cache;
