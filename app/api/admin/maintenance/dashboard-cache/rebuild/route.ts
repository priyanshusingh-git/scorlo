import { jsonNoStore } from "@/lib/api-response";
import { getCurrentAdminSessionUser, isMainAdminUser } from "@/lib/auth/admin";
import { rebuildStudentDashboardCaches } from "@/lib/admin/mutations";
import { rateLimit } from "@/lib/rate-limiter";

export async function POST() {
  const admin = await getCurrentAdminSessionUser();
  if (!admin) {
    return jsonNoStore(
      { error: "unauthorized", message: "Admin session required." },
      { status: 401 }
    );
  }
  if (!isMainAdminUser(admin)) {
    return jsonNoStore(
      { error: "forbidden", message: "Only the main admin can access maintenance." },
      { status: 403 }
    );
  }

  const limit = await rateLimit(String(admin.id), {
    scope: "admin_maintenance_dashboard_cache_rebuild",
    limit: 5,
    windowMs: 15 * 60 * 1000
  });
  if (!limit.success) {
    return jsonNoStore(
      { error: "too_many_requests", message: "Too many cache rebuild requests. Please wait before trying again." },
      { status: 429 }
    );
  }

  try {
    const result = await rebuildStudentDashboardCaches(admin.id);
    return jsonNoStore({
      ok: true,
      message: `App snapshot cache rebuilt for ${result.rebuiltStudents} linked students.`,
      result
    });
  } catch (error) {
    console.error("[api/admin/maintenance/dashboard-cache/rebuild] failed", error);
    return jsonNoStore(
      {
        error: "dashboard_cache_rebuild_failed",
        message: "Unable to rebuild the dashboard cache."
      },
      { status: 500 }
    );
  }
}
