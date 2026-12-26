import { z } from "zod";
import { jsonNoStore } from "@/lib/api-response";
import { getCurrentSessionUser } from "@/lib/auth/session";
import { addSupportReply, getSupportThread } from "@/lib/queries/support";
import { rateLimit } from "@/lib/rate-limiter";

type Context = { params: Promise<{ issueId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const user = await getCurrentSessionUser();
  if (!user || user.role !== "student") return jsonNoStore({ message: "Student session required." }, { status: 401 });
  const id = Number((await params).issueId);
  if (!Number.isSafeInteger(id) || id < 1) return jsonNoStore({ message: "Invalid ticket." }, { status: 400 });
  const thread = await getSupportThread(id, user.id);
  return thread ? jsonNoStore({ thread }) : jsonNoStore({ message: "Ticket not found." }, { status: 404 });
}

export async function POST(request: Request, { params }: Context) {
  const user = await getCurrentSessionUser();
  if (!user || user.role !== "student") return jsonNoStore({ message: "Student session required." }, { status: 401 });
  const id = Number((await params).issueId);
  if (!Number.isSafeInteger(id) || id < 1) return jsonNoStore({ message: "Invalid issue." }, { status: 400 });
  const parsed = z.object({ body: z.string().trim().min(1).max(4000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonNoStore({ message: "Enter a reply of up to 4,000 characters." }, { status: 400 });
  const limit = await rateLimit(String(user.id), { scope: "support_reply", limit: 20, windowMs: 15 * 60 * 1000 });
  if (!limit.success) return jsonNoStore({ message: "Please wait before sending another reply." }, { status: 429 });
  if (await addSupportReply({ issueId: id, authorId: user.id, role: "student", body: parsed.data.body })) return jsonNoStore({ ok: true });
  const thread = await getSupportThread(id, user.id);
  return thread ? jsonNoStore({ message: "This issue is closed." }, { status: 409 })
    : jsonNoStore({ message: "Issue not found." }, { status: 404 });
}
