import "server-only";

import { getSql } from "@/lib/db";

import type { SupportIssueType, SupportIssueStatus, SupportPriority, SupportMessage, SupportThread } from "@/lib/support-types";
export type { SupportIssueType, SupportIssueStatus, SupportPriority } from "@/lib/support-types";

export type StudentSupportIssueRow = {
  id: number;
  issue_type: SupportIssueType;
  title: string;
  description: string;
  roll_no: string | null;
  link_status: string | null;
  status: SupportIssueStatus;
  priority: SupportPriority;
  admin_notes: string | null;
  last_reply_role: "student" | "admin" | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

export type AdminSupportIssueRow = Omit<StudentSupportIssueRow, "last_reply_role"> & {
  app_user_id: number;
  email: string;
  display_name: string | null;
  student_id: number | null;
  student_name: string | null;
  assigned_admin_id: number | null;
  assigned_name: string | null;
};

export type SupportIssueListResult<TIssue> = {
  rows: TIssue[];
  totalCount: number;
  page: number;
  pageSize: number;
};

let supportSchemaPromise: Promise<void> | null = null;

async function ensureSupportIssuesTable() {
  if (!supportSchemaPromise) {
    supportSchemaPromise = (async () => {
      const sql = getSql();
      await sql.query(`
        CREATE TABLE IF NOT EXISTS support_issues (
          id BIGSERIAL PRIMARY KEY,
          app_user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
          student_id BIGINT REFERENCES students(id) ON DELETE SET NULL,
          roll_no VARCHAR(32),
          link_status VARCHAR(32),
          issue_type VARCHAR(32) NOT NULL,
          title VARCHAR(160) NOT NULL,
          description TEXT NOT NULL,
          status VARCHAR(24) NOT NULL DEFAULT 'open',
          admin_notes TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          resolved_at TIMESTAMPTZ
        )
      `);
      await sql.query(`
        ALTER TABLE support_issues
          ADD COLUMN IF NOT EXISTS priority VARCHAR(16) NOT NULL DEFAULT 'normal',
          ADD COLUMN IF NOT EXISTS assigned_admin_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS support_issue_messages (
          id BIGSERIAL PRIMARY KEY,
          issue_id BIGINT NOT NULL REFERENCES support_issues(id) ON DELETE CASCADE,
          author_user_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
          author_role VARCHAR(16) NOT NULL CHECK (author_role IN ('student', 'admin')),
          visibility VARCHAR(16) NOT NULL CHECK (visibility IN ('public', 'internal')),
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await sql.query(`
        CREATE INDEX IF NOT EXISTS ix_support_messages_issue
          ON support_issue_messages(issue_id, created_at, id)
      `);
      await sql.query(`
        CREATE INDEX IF NOT EXISTS ix_support_issues_app_user_id
          ON support_issues(app_user_id)
      `);
      await sql.query(`
        CREATE INDEX IF NOT EXISTS ix_support_issues_status
          ON support_issues(status, created_at DESC)
      `);
      await sql.query(`
        CREATE INDEX IF NOT EXISTS ix_support_issues_student_id
          ON support_issues(student_id)
      `);
    })().catch((error) => {
      supportSchemaPromise = null;
      throw error;
    });
  }

  await supportSchemaPromise;
}

export async function createSupportIssue({
  appUserId,
  studentId,
  rollNo,
  linkStatus,
  issueType,
  title,
  description
}: {
  appUserId: number;
  studentId: number | null;
  rollNo: string | null;
  linkStatus: string | null;
  issueType: SupportIssueType;
  title: string;
  description: string;
}) {
  await ensureSupportIssuesTable();
  const sql = getSql();

  const rows = (await sql`
    INSERT INTO support_issues (
      app_user_id,
      student_id,
      roll_no,
      link_status,
      issue_type,
      title,
      description
    )
    VALUES (
      ${appUserId},
      ${studentId},
      ${rollNo},
      ${linkStatus},
      ${issueType},
      ${title},
      ${description}
    )
    RETURNING id::int AS id
  `) as Array<{ id: number }>;

  return rows[0]?.id ?? null;
}

export async function listSupportIssuesForStudentPaginated({
  appUserId,
  page = 1,
  pageSize = 10
}: {
  appUserId: number;
  page?: number;
  pageSize?: number;
}) {
  await ensureSupportIssuesTable();
  const sql = getSql();
  const normalizedPage = Number.isInteger(page) && page > 0 ? page : 1;
  const normalizedPageSize = Math.max(1, Math.min(50, Math.floor(pageSize)));
  const offset = (normalizedPage - 1) * normalizedPageSize;

  const totalRows = (await sql`
    SELECT COUNT(*)::int AS total
    FROM support_issues
    WHERE app_user_id = ${appUserId}
  `) as Array<{ total: number }>;

  const rows = (await sql`
    SELECT
      id::int,
      issue_type,
      title,
      description,
      roll_no,
      link_status,
      status,
      priority,
      admin_notes,
      COALESCE((
        SELECT m.author_role FROM support_issue_messages m
        WHERE m.issue_id = support_issues.id AND m.visibility = 'public'
        ORDER BY m.created_at DESC, m.id DESC LIMIT 1
      ), CASE WHEN admin_notes IS NOT NULL THEN 'admin' ELSE NULL END) AS last_reply_role,
      created_at::text,
      updated_at::text,
      resolved_at::text
    FROM support_issues
    WHERE app_user_id = ${appUserId}
    ORDER BY created_at DESC, id DESC
    LIMIT ${normalizedPageSize}
    OFFSET ${offset}
  `) as StudentSupportIssueRow[];

  return {
    rows,
    totalCount: totalRows[0]?.total ?? 0,
    page: normalizedPage,
    pageSize: normalizedPageSize
  } satisfies SupportIssueListResult<StudentSupportIssueRow>;
}

export async function listSupportIssuesForAdmin({
  page = 1,
  pageSize = 10,
  status = "",
  priority = "",
  query = ""
}: {
  page?: number;
  pageSize?: number;
  status?: string;
  priority?: string;
  query?: string;
} = {}) {
  await ensureSupportIssuesTable();
  const sql = getSql();
  const normalizedPage = Number.isInteger(page) && page > 0 ? page : 1;
  const normalizedPageSize = Math.max(1, Math.min(50, Math.floor(pageSize)));
  const offset = (normalizedPage - 1) * normalizedPageSize;

  const search = `%${query}%`;
  const totalRows = (await sql`
    SELECT COUNT(*)::int AS total
    FROM support_issues si
    JOIN app_users au ON au.id = si.app_user_id
    LEFT JOIN students st ON st.id = si.student_id
    WHERE (${status} = '' OR si.status = ${status})
      AND (${priority} = '' OR si.priority = ${priority})
      AND (${query} = '' OR si.title ILIKE ${search} OR au.email ILIKE ${search}
        OR st.name ILIKE ${search} OR si.roll_no ILIKE ${search})
  `) as Array<{ total: number }>;

  const rows = (await sql`
    SELECT
      si.id::int,
      si.app_user_id::int,
      au.email,
      au.display_name,
      si.student_id::int,
      st.name AS student_name,
      si.issue_type,
      si.title,
      si.description,
      si.roll_no,
      si.link_status,
      si.status,
      si.priority,
      si.assigned_admin_id::int,
      COALESCE(assigned.display_name, assigned.email) AS assigned_name,
      si.admin_notes,
      si.created_at::text,
      si.updated_at::text,
      si.resolved_at::text
    FROM support_issues si
    JOIN app_users au ON au.id = si.app_user_id
    LEFT JOIN students st ON st.id = si.student_id
    LEFT JOIN app_users assigned ON assigned.id = si.assigned_admin_id
    WHERE (${status} = '' OR si.status = ${status})
      AND (${priority} = '' OR si.priority = ${priority})
      AND (${query} = '' OR si.title ILIKE ${search} OR au.email ILIKE ${search}
        OR st.name ILIKE ${search} OR si.roll_no ILIKE ${search})
    ORDER BY
      CASE si.status
        WHEN 'open' THEN 0
        WHEN 'in_progress' THEN 1
        WHEN 'waiting' THEN 2
        WHEN 'resolved' THEN 3
        ELSE 4
      END,
      CASE si.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,
      si.created_at DESC,
      si.id DESC
    LIMIT ${normalizedPageSize}
    OFFSET ${offset}
  `) as AdminSupportIssueRow[];

  return {
    rows,
    totalCount: totalRows[0]?.total ?? 0,
    page: normalizedPage,
    pageSize: normalizedPageSize
  } satisfies SupportIssueListResult<AdminSupportIssueRow>;
}

export async function updateSupportIssueForAdmin({
  issueId,
  status,
  adminNotes,
  adminUserId
}: {
  issueId: number;
  status: SupportIssueStatus;
  adminNotes: string | null;
  adminUserId: number;
}) {
  await ensureSupportIssuesTable();
  const sql = getSql();

  const beforeRows = (await sql`
    SELECT
      id::int,
      status,
      admin_notes
    FROM support_issues
    WHERE id = ${issueId}
    LIMIT 1
  `) as Array<{ id: number; status: string; admin_notes: string | null }>;

  const before = beforeRows[0] ?? null;
  if (!before) {
    throw new Error("Support issue not found.");
  }

  const rows = (await sql`
    UPDATE support_issues
    SET
      status = ${status},
      admin_notes = ${adminNotes},
      updated_at = NOW(),
      resolved_at = CASE
        WHEN ${status} = 'resolved' THEN NOW()
        ELSE NULL
      END
    WHERE id = ${issueId}
    RETURNING
      id::int AS id,
      status,
      admin_notes
  `) as Array<{ id: number; status: string; admin_notes: string | null }>;

  await sql`
    INSERT INTO admin_audit_logs (
      admin_user_id,
      action_key,
      target_table,
      target_id,
      before_json,
      after_json
    )
    VALUES (
      ${adminUserId},
      'support_issues.update',
      'support_issues',
      ${String(issueId)},
      ${JSON.stringify(before)}::jsonb,
      ${JSON.stringify(rows[0] ?? null)}::jsonb
    )
  `;

  return rows[0] ?? null;
}

export async function getSupportThread(issueId: number, studentUserId?: number): Promise<SupportThread | null> {
  await ensureSupportIssuesTable();
  const sql = getSql();
  const studentView = studentUserId !== undefined;
  const rows = (await sql`
    SELECT si.id::int, si.title, si.description, si.issue_type, si.status, si.priority,
      si.created_at::text, si.updated_at::text, si.admin_notes,
      COALESCE(assigned.display_name, assigned.email) AS assigned_name
    FROM support_issues si
    LEFT JOIN app_users assigned ON assigned.id = si.assigned_admin_id
    WHERE si.id = ${issueId} AND (${!studentView} OR si.app_user_id = ${studentUserId ?? 0})
  `) as Array<Omit<SupportThread, "messages"> & { admin_notes: string | null }>;
  const issue = rows[0];
  if (!issue) return null;
  const messages = (await sql`
    SELECT m.id::int, m.body, m.visibility, m.author_role, m.created_at::text,
      COALESCE(u.display_name, CASE WHEN m.author_role = 'admin' THEN 'Support team' ELSE 'Student' END) AS author_name
    FROM support_issue_messages m
    LEFT JOIN app_users u ON u.id = m.author_user_id
    WHERE m.issue_id = ${issueId} AND (${!studentView} OR m.visibility = 'public')
    ORDER BY m.created_at ASC, m.id ASC
  `) as SupportMessage[];
  // Earlier versions displayed admin_notes to students. Preserve those public updates.
  if (issue.admin_notes) {
    messages.unshift({
      id: 0, body: issue.admin_notes, visibility: "public", author_role: "admin",
      author_name: "Support team", created_at: issue.updated_at
    });
  }
  const { admin_notes: _legacyNotes, ...thread } = issue;
  return { ...thread, assigned_name: studentView ? null : thread.assigned_name, messages };
}

export async function addStudentSupportReply(issueId: number, userId: number, body: string) {
  await ensureSupportIssuesTable();
  const sql = getSql();
  const rows = (await sql`
    WITH updated AS (
      UPDATE support_issues SET
        status = CASE WHEN status IN ('waiting', 'resolved', 'dismissed') THEN 'open' ELSE status END,
        resolved_at = CASE WHEN status IN ('waiting', 'resolved', 'dismissed') THEN NULL ELSE resolved_at END,
        updated_at = NOW()
      WHERE id = ${issueId} AND app_user_id = ${userId}
      RETURNING id
    )
    INSERT INTO support_issue_messages (issue_id, author_user_id, author_role, visibility, body)
    SELECT id, ${userId}, 'student', 'public', ${body} FROM updated
    RETURNING id::int
  `) as Array<{ id: number }>;
  return Boolean(rows[0]);
}

export async function updateSupportThread({
  issueId, adminId, status, priority, assignToMe, body, visibility = "public"
}: {
  issueId: number;
  adminId: number;
  status?: SupportIssueStatus;
  priority?: SupportPriority;
  assignToMe?: boolean;
  body?: string;
  visibility?: "public" | "internal";
}) {
  await ensureSupportIssuesTable();
  const sql = getSql();
  const rows = (await sql`
    WITH previous AS (
      SELECT id, status, priority, assigned_admin_id FROM support_issues WHERE id = ${issueId} FOR UPDATE
    ), updated AS (
      UPDATE support_issues SET
        status = COALESCE(${status ?? null}::varchar, status),
        priority = COALESCE(${priority ?? null}::varchar, priority),
        assigned_admin_id = CASE WHEN ${assignToMe === true} THEN ${adminId} ELSE assigned_admin_id END,
        resolved_at = CASE
          WHEN ${status ?? null}::varchar IN ('resolved', 'dismissed') THEN COALESCE(resolved_at, NOW())
          WHEN ${status ?? null}::varchar IS NOT NULL THEN NULL
          ELSE resolved_at END,
        updated_at = NOW()
      WHERE id = (SELECT id FROM previous)
      RETURNING id, status, priority, assigned_admin_id
    ), message AS (
      INSERT INTO support_issue_messages (issue_id, author_user_id, author_role, visibility, body)
      SELECT id, ${adminId}, 'admin', ${visibility}, ${body ?? ""} FROM updated
      WHERE ${Boolean(body)}
      RETURNING id
    ), audit AS (
      INSERT INTO admin_audit_logs (admin_user_id, action_key, target_table, target_id, before_json, after_json)
      SELECT ${adminId}, 'support_issues.update', 'support_issues', updated.id::text,
        jsonb_build_object('status', previous.status, 'priority', previous.priority, 'assigned_admin_id', previous.assigned_admin_id),
        jsonb_build_object('status', updated.status, 'priority', updated.priority, 'assigned_admin_id', updated.assigned_admin_id,
          'message_added', ${Boolean(body)}::boolean, 'visibility', ${visibility}::text)
      FROM updated JOIN previous ON previous.id = updated.id
      RETURNING id
    )
    SELECT id::int FROM updated
  `) as Array<{ id: number }>;
  return Boolean(rows[0]);
}
