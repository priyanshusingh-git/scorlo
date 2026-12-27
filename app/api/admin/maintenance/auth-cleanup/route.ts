import { jsonNoStore } from "@/lib/api-response";
import { getFirebaseAdminAuth } from "@/lib/firebase/admin";
import { getCurrentAdminSessionUser, isMainAdminUser } from "@/lib/auth/admin";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limiter";

export async function POST() {
  try {
    const admin = await getCurrentAdminSessionUser();
    if (!admin) {
      return jsonNoStore({ error: "unauthorized", message: "Admin session required." }, { status: 401 });
    }
    if (!isMainAdminUser(admin)) {
      return jsonNoStore(
        { error: "forbidden", message: "Only the main admin can access maintenance." },
        { status: 403 }
      );
    }

    const limit = await rateLimit(String(admin.id), {
      scope: "admin_maintenance_auth_cleanup",
      limit: 3,
      windowMs: 15 * 60 * 1000
    });
    if (!limit.success) {
      return jsonNoStore(
        { error: "too_many_requests", message: "Too many cleanup requests. Please wait before trying again." },
        { status: 429 }
      );
    }

    const auth = getFirebaseAdminAuth();
    const now = Date.now();
    const fortyEightHoursAgo = now - (48 * 60 * 60 * 1000); // 48 hours in ms
    const MAX_SCANNED_USERS = 10000;

    let totalUsers = 0;
    let deletedCount = 0;
    let nextPageToken: string | undefined;

    // Process in batches of 1000 with a safety cap so serverless requests don't hang
    do {
      const listUsersResult = await auth.listUsers(1000, nextPageToken);
      totalUsers += listUsersResult.users.length;

      const unverifiedUsers = listUsersResult.users.filter((user) => {
        const email = user.email?.toLowerCase() || "";
        const creationTime = new Date(user.metadata.creationTime).getTime();

        // --- SAFEGUARD: MAKE @scorlo.in COMPLETELY IMMUNE ---
        if (email.endsWith("@scorlo.in")) return false;

        // --- SAFEGUARD: NEVER DELETE VERIFIED USERS ---
        if (user.emailVerified) return false;

        // --- SAFEGUARD: 48H BUFFER ---
        if (creationTime >= fortyEightHoursAgo) return false;

        return true;
      });

      if (unverifiedUsers.length > 0) {
        const uidsToDelete = unverifiedUsers.map((u) => u.uid);
        const deleteResult = await auth.deleteUsers(uidsToDelete);
        deletedCount += deleteResult.successCount;

        if (deleteResult.failureCount > 0) {
          console.error(`[auth-cleanup] Failed to delete ${deleteResult.failureCount} users`, deleteResult.errors);
        }
      }

      nextPageToken = totalUsers >= MAX_SCANNED_USERS ? undefined : listUsersResult.pageToken;
    } while (nextPageToken);

    await prisma.admin_audit_logs.create({
      data: {
        admin_user_id: BigInt(admin.id),
        action_key: "auth.cleanup_unverified",
        target_table: "firebase_auth",
        target_id: "unverified_users",
        before_json: undefined,
        after_json: {
          scanned_count: totalUsers,
          deleted_count: deletedCount
        }
      }
    });

    console.info(`[auth-cleanup] Completed. Scanned: ${totalUsers}, Deleted: ${deletedCount}`);

    return jsonNoStore({
      message: `Successfully purged ${deletedCount} unverified student accounts.`,
      deletedCount,
      scannedCount: totalUsers
    });
  } catch (error) {
    console.error("[auth-cleanup] error", error);
    return jsonNoStore(
      { error: "cleanup_failed", message: "Unable to complete authentication cleanup." },
      { status: 500 }
    );
  }
}
