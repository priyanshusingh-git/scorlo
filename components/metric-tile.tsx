import { Activity, AlertCircle, Award, Percent } from "lucide-react";
import type { DashboardMetricTile } from "@/lib/dashboard-view";

const metricIcons = {
  accent: Award,
  warning: Percent,
  success: Activity,
  danger: AlertCircle
};

export function MetricTile({ metric }: { metric: DashboardMetricTile }) {
  const Icon = metricIcons[metric.tone];
  return (
    <div className={`student-metric student-metric-${metric.tone}`}>
      <div className="student-metric-top">
        <span className="student-metric-icon"><Icon size={19} strokeWidth={1.9} aria-hidden="true" /></span>
        <span className="student-metric-label">{metric.label}</span>
      </div>
      <div className="student-metric-value">{metric.value}</div>
    </div>
  );
}
