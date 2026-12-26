import { headers } from "next/headers";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limiter";

const metricSchema = z.object({
  name: z.enum(["CLS", "FCP", "INP", "LCP", "TTFB", "FID"]),
  value: z.number().finite().nonnegative(),
  id: z.string().max(100),
  route: z.enum(["home", "login", "results", "rankings", "profile", "support", "other", "admin",
    "admin/students", "admin/users", "admin/admins", "admin/branches", "admin/issues",
    "admin/maintenance", "admin/profile", "admin/links"]),
  device: z.enum(["mobile", "desktop"])
});

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "production" || process.env.PERFORMANCE_MONITORING_ENABLED === "false") {
    return new Response(null, { status: 204 });
  }
  const head = await headers();
  const forwardedFor = head.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() || head.get("x-real-ip") || "anonymous";
  const limit = await rateLimit(ip, {
    scope: "web_vitals_ingest",
    limit: 60,
    windowMs: 60 * 1000
  });
  if (!limit.success) {
    return new Response(null, { status: 429 });
  }
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 1024) return new Response(null, { status: 413 });
  const body = await request.text();
  if (body.length > 1024) return new Response(null, { status: 413 });
  let data: unknown;
  try { data = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  const parsed = metricSchema.safeParse(data);
  if (!parsed.success) return new Response(null, { status: 400 });
  // Structured platform logs can be exported to a metrics backend.
  console.info(JSON.stringify({ event: "web_vital", ...parsed.data }));
  return new Response(null, { status: 204 });
}
