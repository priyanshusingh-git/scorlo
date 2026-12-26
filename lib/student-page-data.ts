import "server-only";

import { cache } from "react";
import { requireStudentSession } from "@/lib/auth/session";
import { getStudentLinkForUser } from "@/lib/queries/student-link";
import { getStudentAppSnapshot } from "@/lib/queries/dashboard";

// Request-scoped memoization shares these reads between layouts and pages.
export const getStudentShellData = cache(async () => {
  const user = await requireStudentSession();
  const link = await getStudentLinkForUser(user.id);
  return { user, link };
});

export const getStudentPageSnapshot = cache(async () => {
  const { link } = await getStudentShellData();
  return link?.status === "linked" && link.student_id
    ? getStudentAppSnapshot(link.student_id)
    : null;
});

export const getStudentProfile = cache(async () => {
  const { link } = await getStudentShellData();
  if (link?.status !== "linked" || !link.student_id) return null;
  const { getSql } = await import("@/lib/db");
  const sql = getSql();
  const rows = await sql`
    SELECT id::int, roll_no, name, branch_name, course_name, institute_name
    FROM students WHERE id = ${link.student_id} LIMIT 1
  ` as Array<import("@/lib/queries/dashboard").DashboardPayload["student"]>;
  return rows[0] ?? null;
});
