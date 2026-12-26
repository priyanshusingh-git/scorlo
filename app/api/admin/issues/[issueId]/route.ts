import { z } from "zod";
import { jsonNoStore } from "@/lib/api-response";
import { getCurrentAdminSessionUser, isMainAdminUser } from "@/lib/auth/admin";
import { addSupportReply, getSupportThread, updateSupportThread } from "@/lib/queries/support";
import { SUPPORT_PRIORITIES, SUPPORT_STATUSES } from "@/lib/support-types";

const updateSchema = z.object({
  status: z.enum(SUPPORT_STATUSES).optional(),
  priority: z.enum(SUPPORT_PRIORITIES).optional()
}).strict().refine((value) => Boolean(value.status || value.priority), "No changes supplied.");

type Context = { params: Promise<{ issueId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const admin = await getCurrentAdminSessionUser();
  if (!admin || !isMainAdminUser(admin)) return jsonNoStore({ message: "Admin access required." }, { status: 403 });
  const id = Number((await params).issueId);
  if (!Number.isSafeInteger(id) || id < 1) return jsonNoStore({ message: "Invalid ticket." }, { status: 400 });
  const thread = await getSupportThread(id);
  return thread ? jsonNoStore({ thread }) : jsonNoStore({ message: "Ticket not found." }, { status: 404 });
}

export async function PATCH(request: Request, { params }: Context) {
  const admin = await getCurrentAdminSessionUser();
  if (!admin || !isMainAdminUser(admin)) return jsonNoStore({ message: "Admin access required." }, { status: 403 });
  const id = Number((await params).issueId);
  if (!Number.isSafeInteger(id) || id < 1) return jsonNoStore({ message: "Invalid ticket." }, { status: 400 });
  const rawBody = await request.json().catch(() => null);
  if (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)) {
    const hasLegacyKeys = ["assignToMe", "body", "visibility"].some((key) => key in rawBody);
    if (hasLegacyKeys) {
      return jsonNoStore(
        { message: "Please refresh the page to use the updated issue controls." },
        { status: 400 }
      );
    }
  }
  const parsed = updateSchema.safeParse(rawBody);
  if (!parsed.success) return jsonNoStore({ message: parsed.error.issues[0]?.message ?? "Invalid update." }, { status: 400 });
  const saved = await updateSupportThread({ issueId: id, adminId: admin.id, ...parsed.data });
  if (saved) return jsonNoStore({ ok: true });
  const thread = await getSupportThread(id);
  return thread
    ? jsonNoStore({ message: "This issue is closed and can no longer be updated." }, { status: 409 })
    : jsonNoStore({ message: "Ticket not found." }, { status: 404 });
}

export async function POST(request: Request, { params }: Context) {
  const admin = await getCurrentAdminSessionUser();
  if (!admin || !isMainAdminUser(admin)) return jsonNoStore({ message: "Admin access required." }, { status: 403 });
  const id = Number((await params).issueId);
  if (!Number.isSafeInteger(id) || id < 1) return jsonNoStore({ message: "Invalid issue." }, { status: 400 });
  const parsed = z.object({ body: z.string().trim().min(1).max(4000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonNoStore({ message: "Enter a reply of up to 4,000 characters." }, { status: 400 });
  if (await addSupportReply({ issueId: id, authorId: admin.id, role: "admin", body: parsed.data.body })) return jsonNoStore({ ok: true });
  const thread = await getSupportThread(id);
  return thread ? jsonNoStore({ message: "This issue is closed." }, { status: 409 })
    : jsonNoStore({ message: "Issue not found." }, { status: 404 });
}
