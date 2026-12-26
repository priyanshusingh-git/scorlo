import { z } from "zod";
import { jsonNoStore } from "@/lib/api-response";
import { getCurrentAdminSessionUser, isMainAdminUser } from "@/lib/auth/admin";
import { getSupportThread, updateSupportThread } from "@/lib/queries/support";
import { SUPPORT_PRIORITIES, SUPPORT_STATUSES } from "@/lib/support-types";

const updateSchema = z.object({
  status: z.enum(SUPPORT_STATUSES).optional(),
  priority: z.enum(SUPPORT_PRIORITIES).optional(),
  assignToMe: z.boolean().optional(),
  body: z.string().trim().min(1).max(4000).optional(),
  visibility: z.enum(["public", "internal"]).optional()
}).refine((value) => Boolean(value.status || value.priority || value.assignToMe || value.body), "No changes supplied.");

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
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonNoStore({ message: parsed.error.issues[0]?.message ?? "Invalid update." }, { status: 400 });
  const saved = await updateSupportThread({ issueId: id, adminId: admin.id, ...parsed.data });
  return saved ? jsonNoStore({ ok: true }) : jsonNoStore({ message: "Ticket not found." }, { status: 404 });
}
