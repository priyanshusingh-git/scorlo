"use client";

import { useState, type ReactNode } from "react";

export function MaintenanceActivityTabs({ rankings, dashboard, rankingCount, dashboardCount }: {
  rankings: ReactNode; dashboard: ReactNode; rankingCount: number; dashboardCount: number;
}) {
  const [tab, setTab] = useState<"rankings" | "dashboard">("rankings");
  return <div className="maintenance-activity">
    <div className="maintenance-tabs" role="group" aria-label="Activity type">
      <button type="button" aria-pressed={tab === "rankings"} onClick={() => setTab("rankings")}>Ranking activity <span>{rankingCount}</span></button>
      <button type="button" aria-pressed={tab === "dashboard"} onClick={() => setTab("dashboard")}>Dashboard activity <span>{dashboardCount}</span></button>
    </div>
    <div>{tab === "rankings" ? rankings : dashboard}</div>
  </div>;
}
