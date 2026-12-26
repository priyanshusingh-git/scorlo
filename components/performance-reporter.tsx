"use client";

import { useReportWebVitals } from "next/web-vitals";

// Sample a document once so all of its reported metrics stay together.
let sampled: boolean | undefined;
let initialRoute: string | undefined;

function routeGroup(path: string) {
  const route = path.split("/").filter(Boolean)[0] ?? "home";
  if (route === "admin") {
    const section = path.split("/")[2];
    return ["students", "users", "admins", "branches", "issues", "maintenance", "profile", "links"].includes(section)
      ? `admin/${section}` : "admin";
  }
  return ["home", "login", "results", "rankings", "profile", "support"].includes(route) ? route : "other";
}

export function PerformanceReporter() {
  useReportWebVitals((metric) => {
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_PERFORMANCE_MONITORING === "off") return;
    if (sampled === undefined) sampled = Math.random() < 0.1;
    if (!sampled) return;
    initialRoute ??= routeGroup(window.location.pathname);
    const payload = JSON.stringify({
      name: metric.name,
      value: metric.value,
      id: metric.id,
      route: initialRoute,
      device: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop"
    });
    const blob = new Blob([payload], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/performance", blob)) {
      void fetch("/api/performance", {
        method: "POST", body: payload, headers: { "Content-Type": "application/json" }, keepalive: true
      }).catch(() => {});
    }
  });
  return null;
}
