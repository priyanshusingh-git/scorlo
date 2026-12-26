import { Suspense } from "react";
import { UsersRound, UserRound, Link2, Clock3, CircleX, GraduationCap, ListOrdered } from "lucide-react";
import { redirect } from "next/navigation";
import { AdminSectionFallback, AdminStatsFallback } from "@/components/admin-stream-fallback";
import { SectionBlock } from "@/components/section-block";
import { StatusBadge } from "@/components/status-badge";
import { formatAdminActionLabel, formatAdminTargetLabel } from "@/lib/admin-audit-label";
import { isMainAdminUser, requireAdminSession } from "@/lib/auth/admin";
import { formatDateTimeLabel } from "@/lib/format-date";
import { getAdminOverview } from "@/lib/queries/admin";

export default async function AdminOverviewPage() {
  const admin = await requireAdminSession();
  const isMainAdmin = isMainAdminUser(admin);

  if (!isMainAdmin) {
    redirect("/admin/students");
  }

  const overviewPromise = getAdminOverview();

  return (
    <div className="admin-overview">
      <header className="admin-overview-header"><h1>Admin overview</h1></header>
      <Suspense fallback={<AdminStatsFallback />}>
        <OverviewStats overviewPromise={overviewPromise} />
      </Suspense>

      <section className="admin-overview-activity">
        <Suspense
          fallback={
            <AdminSectionFallback
              title="Recent login activity"
              description=""
              rows={5}
            />
          }
        >
          <RecentLoginsSection overviewPromise={overviewPromise} />
        </Suspense>

        <Suspense
          fallback={
            <AdminSectionFallback
              title="Recent admin actions"
              description=""
              rows={5}
            />
          }
        >
          <RecentAuditLogsSection overviewPromise={overviewPromise} />
        </Suspense>
      </section>
    </div>
  );
}

async function OverviewStats({
  overviewPromise
}: {
  overviewPromise: ReturnType<typeof getAdminOverview>;
}) {
  const overview = await overviewPromise;

  return (
    <section className="admin-overview-stats" aria-label="Overview statistics">
      <StatCard icon={UsersRound} label="App users" value={overview.counts.totalUsers} />
      <StatCard icon={UserRound} label="Admins" value={overview.counts.totalAdmins} />
      <StatCard icon={Link2} label="Linked accounts" value={overview.counts.linkedAccounts} />
      <StatCard icon={Clock3} label="Pending requests" value={overview.counts.pendingRequests} />
      <StatCard icon={CircleX} label="Rejected links" value={overview.counts.rejectedLinks} />
      <StatCard icon={GraduationCap} label="Students" value={overview.counts.totalStudents} />
      <StatCard icon={ListOrdered} label="Ranking rows" value={overview.counts.totalRankingRows} />
    </section>
  );
}

async function RecentLoginsSection({
  overviewPromise
}: {
  overviewPromise: ReturnType<typeof getAdminOverview>;
}) {
  const overview = await overviewPromise;

  return (
    <SectionBlock
      title="Recent login activity"
      className="admin-overview-panel"
    >
      <div className="admin-overview-list">
        {overview.recentLogins.map((user) => (
          <div
            key={user.id}
            className="admin-overview-row"
          >
            <div>
              <div className="text-sm font-semibold text-ink">{user.email}</div>
              <div className="text-xs text-slate">
                {user.display_name ?? "No display name"} • Last login {formatDateTimeLabel(user.last_login_at)}
              </div>
            </div>
            <StatusBadge tone={user.role === "admin" ? "warning" : "info"}>{user.role}</StatusBadge>
          </div>
        ))}
      </div>
    </SectionBlock>
  );
}

async function RecentAuditLogsSection({
  overviewPromise
}: {
  overviewPromise: ReturnType<typeof getAdminOverview>;
}) {
  const overview = await overviewPromise;

  return (
    <SectionBlock
      title="Recent admin actions"
      className="admin-overview-panel"
    >
      <div className="admin-overview-list">
        {overview.recentAuditLogs.length > 0 ? (
          overview.recentAuditLogs.map((log) => (
            <div
              key={log.id}
              className="admin-overview-row"
            >
              <div>
                <div className="text-sm font-semibold text-ink">{formatAdminActionLabel(log.action_key)}</div>
                <div className="text-xs text-slate">
                  {formatAdminTargetLabel(log.target_table, log.target_id)} • {log.admin_email}
                </div>
              </div>
              <StatusBadge tone="accent">{formatDateTimeLabel(log.created_at)}</StatusBadge>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate">No admin actions have been recorded yet.</p>
        )}
      </div>
    </SectionBlock>
  );
}

function StatCard({ label, value, icon: Icon }: {
  label: string;
  value: number;
  icon: typeof UsersRound;
}) {
  return (
    <article className="admin-overview-stat">
      <div className="admin-overview-stat-heading">
        <span className="admin-overview-stat-icon"><Icon size={18} aria-hidden="true" /></span>
        <span>{label}</span>
      </div>
      <div className="admin-overview-stat-value">{value.toLocaleString("en-IN")}</div>
    </article>
  );
}
