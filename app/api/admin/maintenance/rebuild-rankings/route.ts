import { jsonNoStore } from "@/lib/api-response";
import { getCurrentAdminSessionUser, isMainAdminUser } from "@/lib/auth/admin";
import { rebuildStudentRankings } from "@/lib/admin/mutations";
import { rateLimit } from "@/lib/rate-limiter";

export async function POST(request: Request) {
  const admin = await getCurrentAdminSessionUser();
  if (!admin) {
    return jsonNoStore({ error: "unauthorized", message: "Admin session required." }, { status: 401 });
  }
  if (!isMainAdminUser(admin)) {
    return jsonNoStore({ error: "forbidden", message: "Only the main admin can access maintenance." }, { status: 403 });
  }

  const limit = await rateLimit(String(admin.id), {
    scope: "admin_maintenance_rebuild_rankings",
    limit: 5,
    windowMs: 15 * 60 * 1000
  });
  if (!limit.success) {
    return jsonNoStore(
      { error: "too_many_requests", message: "Too many ranking rebuild requests. Please wait before trying again." },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as { passingYear?: unknown } | null;
    const passingYear = typeof body?.passingYear === "number" ? body.passingYear : undefined;
    const result = await rebuildStudentRankings(admin.id, { passingYear });
    return jsonNoStore({
      ok: true,
      message:
        result.passingYear === null
          ? `Ranking cache rebuilt with ${result.totalRows} rows and ${result.refreshedSnapshots} app snapshots refreshed.`
          : `Batch ${result.passingYear} ranking cache rebuilt with ${result.affectedRows} affected rows and ${result.refreshedSnapshots} app snapshots refreshed.`,
      result
    });
  } catch (error) {
    console.error("[api/admin/maintenance/rebuild-rankings] failed", error);
    return jsonNoStore(
      { error: "ranking_rebuild_failed", message: "Unable to rebuild rankings." },
      { status: 500 }
    );
  }
}
