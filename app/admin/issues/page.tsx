import { IssueFilterControl } from "@/components/issue-filter-control";
import { AdminSupportIssuesBoard } from "@/components/admin-support-issues-board";
import { requireMainAdminSession } from "@/lib/auth/admin";
import { listSupportIssuesForAdmin } from "@/lib/queries/support";
import { AdminUrlPagination } from "@/components/admin-url-pagination";
import { SUPPORT_STATUSES, SUPPORT_PRIORITIES } from "@/lib/support-types";

type PageProps = { searchParams?: Promise<{ page?: string; pageSize?: string; status?: string; priority?: string; q?: string }> };

function parsePositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export default async function AdminIssuesPage({ searchParams }: PageProps) {
  await requireMainAdminSession();
  const params = await searchParams;
  const page = parsePositiveInt(params?.page, 1);
  const requestedSize = parsePositiveInt(params?.pageSize, 10);
  const pageSize = [10, 20, 50].includes(requestedSize) ? requestedSize : 10;
  const status = SUPPORT_STATUSES.find((value) => value === params?.status) ?? "";
  const priority = SUPPORT_PRIORITIES.find((value) => value === params?.priority) ?? "";
  const query = (params?.q ?? "").trim().slice(0, 160);
  const issues = await listSupportIssuesForAdmin({ page, pageSize, status, priority, query });
  return <div className="admin-issues-page">
    <header className="admin-overview-header"><h1>Issues</h1></header>
    <section className="admin-issues-panel">
      <div className="issue-queue-heading">
        <h2>Issue queue</h2>
        <IssueFilterControl status={status} priority={priority} query={query} pageSize={pageSize} />
      </div>
      <AdminSupportIssuesBoard issues={issues.rows} />
      <AdminUrlPagination page={issues.page} total={issues.totalCount} pageSize={issues.pageSize} />
    </section>
  </div>;
}
