import { jsonNoStore } from "@/lib/api-response";
import { getCurrentAdminSessionUser, isMainAdminUser } from "@/lib/auth/admin";
import { rebuildStudentRankings } from "@/lib/admin/mutations";

export async function POST(request: Request) {
  const admin = await getCurrentAdminSessionUser();
  if (!admin) {
    return jsonNoStore({ error: "unauthorized", message: "Admin session required." }, { status: 401 });
  }
  if (!isMainAdminUser(admin)) {
    return jsonNoStore({ error: "forbidden", message: "Only the main admin can access maintenance." }, { status: 403 });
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
    return jsonNoStore(
      { error: "ranking_rebuild_failed", message: error instanceof Error ? error.message : "Unable to rebuild rankings." },
      { status: 400 }
    );
  }
}
