import { Suspense, type ReactNode } from "react";
import { Activity, BarChart3, Database, UsersRound } from "lucide-react";
import {
  DashboardCacheClearButton, DashboardCacheRebuildButton, RankingRebuildButton, AuthCleanupButton
} from "@/components/admin-actions";
import { AdminSectionFallback } from "@/components/admin-stream-fallback";
import { MaintenanceActivityTabs } from "@/components/maintenance-activity-tabs";
import { requireMainAdminSession } from "@/lib/auth/admin";
import { getAdminMaintenanceInfo } from "@/lib/queries/admin";
import { formatDateTimeLabel } from "@/lib/format-date";

export default async function AdminMaintenancePage() {
  await requireMainAdminSession();
  const infoPromise = getAdminMaintenanceInfo();
  return <div className="admin-maintenance-page">
    <header className="admin-overview-header"><h1>Maintenance</h1></header>
    <Suspense fallback={<AdminSectionFallback title="Maintenance" description="" rows={4} />}>
      <MaintenanceWorkspace infoPromise={infoPromise} />
    </Suspense>
  </div>;
}

function MaintenanceCard({ icon, title, description, children }: {
  icon: ReactNode; title: string; description: string; children: ReactNode;
}) {
  return <article className="maintenance-tool-card">
    <div className="maintenance-tool-heading"><span aria-hidden="true">{icon}</span><h3>{title}</h3></div>
    <p>{description}</p>
    <div className="maintenance-tool-actions">{children}</div>
  </article>;
}

async function MaintenanceWorkspace({ infoPromise }: {
  infoPromise: ReturnType<typeof getAdminMaintenanceInfo>;
}) {
  const info = await infoPromise;
  const rankings = info.recentRankingRebuilds.length ? <div className="maintenance-log-list">
    {info.recentRankingRebuilds.map(entry => <article key={entry.id} className="maintenance-log-row">
      <div><strong>{entry.after_json && "passing_year" in entry.after_json && entry.after_json.passing_year
        ? `Batch ${String(entry.after_json.passing_year)} rebuild` : "Full rebuild"}</strong>
        <p>{entry.admin_email}</p></div>
      <div className="maintenance-log-meta"><time>{formatDateTimeLabel(entry.created_at)}</time>
        <span>{entry.after_json && "total_rows" in entry.after_json ? `${String(entry.after_json.total_rows)} rows` : "Row count unavailable"}</span></div>
    </article>)}
  </div> : <p className="maintenance-empty">No ranking rebuilds have been logged.</p>;

  const dashboard = info.recentDashboardCacheActions.length ? <div className="maintenance-log-list">
    {info.recentDashboardCacheActions.map(entry => <article key={entry.id} className="maintenance-log-row">
      <div><strong>{entry.action_key === "dashboard_cache.clear" ? "Cache cleared" : entry.action_key === "dashboard_cache.rebuild" ? "Cache rebuilt" : entry.action_key}</strong>
        <p>{entry.admin_email}</p></div>
      <div className="maintenance-log-meta"><time>{formatDateTimeLabel(entry.created_at)}</time>
        <span>{entry.after_json && "total_rows" in entry.after_json ? `${String(entry.after_json.total_rows)} rows` : "Row count unavailable"}</span></div>
    </article>)}
  </div> : <p className="maintenance-empty">No dashboard cache actions have been logged.</p>;

  return <>
    <div className="maintenance-summary">
      <div><span><BarChart3 size={18} /></span><section><p>Ranking cache</p><strong>{info.totalRankingRows.toLocaleString()}</strong><small>Stored rows</small></section></div>
      <div><span><Database size={18} /></span><section><p>Dashboard cache</p><strong>{info.totalDashboardCacheRows.toLocaleString()}</strong><small>Stored rows</small></section></div>
    </div>
    <section className="maintenance-work-section">
      <h2>Maintenance tools</h2>
      <div className="maintenance-tool-grid">
        <MaintenanceCard icon={<BarChart3 size={18} />} title="Ranking cache"
          description="Rebuild rankings for a batch or for all batches.">
          <RankingRebuildButton />
        </MaintenanceCard>
        <MaintenanceCard icon={<Database size={18} />} title="Dashboard cache"
          description="Rebuild or clear cached dashboards for linked students.">
          <DashboardCacheRebuildButton /><DashboardCacheClearButton />
        </MaintenanceCard>
        <MaintenanceCard icon={<UsersRound size={18} />} title="Authentication"
          description="Remove unverified accounts older than 48 hours.">
          <AuthCleanupButton />
        </MaintenanceCard>
      </div>
    </section>
    <section className="maintenance-work-section">
      <h2 className="maintenance-activity-title"><Activity size={19} /> Recent activity</h2>
      <MaintenanceActivityTabs rankings={rankings} dashboard={dashboard}
        rankingCount={info.recentRankingRebuilds.length} dashboardCount={info.recentDashboardCacheActions.length} />
    </section>
  </>;
}
