import { z } from "zod";
import { jsonNoStore } from "@/lib/api-response";
import { updateStaffPassword } from "@/lib/admin/mutations";
import { getCurrentAdminSessionUser, isMainAdminUser } from "@/lib/auth/admin";
import { rateLimit } from "@/lib/rate-limiter";

const bodySchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer.")
});

function getUserId(value: string) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Invalid staff user id.");
  }
  return id;
}

export async function PATCH(request: Request, context: { params: Promise<{ userId: string }> }) {
  const admin = await getCurrentAdminSessionUser();
  if (!admin) {
    return jsonNoStore({ error: "unauthorized", message: "Admin session required." }, { status: 401 });
  }

  if (!isMainAdminUser(admin)) {
    return jsonNoStore(
      { error: "forbidden", message: "Only the main admin can change staff passwords." },
      { status: 403 }
    );
  }

  const limit = await rateLimit(String(admin.id), {
    scope: "admin_staff_password_update",
    limit: 10,
    windowMs: 15 * 60 * 1000
  });
  if (!limit.success) {
    return jsonNoStore(
      { error: "too_many_requests", message: "Too many password change attempts. Please wait and try again." },
      { status: 429 }
    );
  }

  try {
    const body = bodySchema.parse(await request.json());
    const { userId } = await context.params;
    await updateStaffPassword(admin.id, getUserId(userId), body);
    return jsonNoStore({ ok: true, message: "Staff password updated." });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return jsonNoStore(
        { error: "staff_password_update_failed", message: error.issues[0]?.message ?? "Invalid password." },
        { status: 400 }
      );
    }

    const message = error instanceof Error ? error.message : "";
    const isKnownValidationError =
      message === "Invalid staff user id." ||
      message === "Only the main admin can change staff passwords." ||
      message === "Password must be at least 8 characters." ||
      message === "Staff account not found." ||
      message === "The main admin password cannot be changed here." ||
      message === "Staff authentication account not found.";

    if (!isKnownValidationError) {
      console.error("[api/admin/admins/password] failed", error);
    }

    return jsonNoStore(
      {
        error: "staff_password_update_failed",
        message: isKnownValidationError ? message : "Unable to update staff password."
      },
      { status: isKnownValidationError ? 400 : 500 }
    );
  }
}
