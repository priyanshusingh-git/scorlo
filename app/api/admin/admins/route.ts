import { jsonNoStore } from "@/lib/api-response";
import { z } from "zod";
import { createStaffAccount } from "@/lib/admin/mutations";
import { getCurrentAdminSessionUser } from "@/lib/auth/admin";
import { rateLimit } from "@/lib/rate-limiter";
import { STAFF_TYPES } from "@/lib/staff-access";

const bodySchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  staffType: z.enum(STAFF_TYPES),
  branchName: z.string().trim().optional().nullable()
});

export async function POST(request: Request) {
  const admin = await getCurrentAdminSessionUser();
  if (!admin) {
    return jsonNoStore({ error: "unauthorized", message: "Admin session required." }, { status: 401 });
  }

  const limit = await rateLimit(String(admin.id), {
    scope: "admin_staff_create",
    limit: 10,
    windowMs: 15 * 60 * 1000
  });
  if (!limit.success) {
    return jsonNoStore(
      { error: "too_many_requests", message: "Too many staff creation attempts. Please wait and try again." },
      { status: 429 }
    );
  }

  try {
    const body = bodySchema.parse(await request.json());
    await createStaffAccount(admin.id, body);
    return jsonNoStore({ ok: true, message: "Staff account created." });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return jsonNoStore(
        { error: "staff_create_failed", message: error.issues[0]?.message ?? "Invalid staff details." },
        { status: 400 }
      );
    }

    console.error("[api/admin/admins] create failed", error);
    return jsonNoStore(
      { error: "staff_create_failed", message: "Unable to create staff account." },
      { status: 400 }
    );
  }
}
