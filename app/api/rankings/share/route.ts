import { z } from "zod";
import { jsonNoStore } from "@/lib/api-response";
import { getCurrentSessionUser } from "@/lib/auth/session";
import { getStudentLinkForUser } from "@/lib/queries/student-link";
import { rateLimit } from "@/lib/rate-limiter";
import {
  getRankingShareByUserId,
  revokeRankingShare,
  upsertRankingShare
} from "@/lib/queries/ranking-shares";

const shareSchema = z
  .object({
    showBranch: z.boolean().default(true),
    showBatch: z.boolean().default(false),
    focusMetric: z.enum(["percentage", "cgpa", "latest"]).default("cgpa"),
    showCgpa: z.boolean().default(true),
    showPercentage: z.boolean().default(true),
    showLatest: z.boolean().default(true),
    showSemesters: z.boolean().default(false),
    hiddenSemesters: z.array(z.number().int().min(1).max(20)).max(20).default([]),
    theme: z.enum(["midnight", "teal", "cream", "obsidian", "indigo"]).default("cream"),
    showName: z.boolean().default(true),
    showRollNo: z.boolean().default(false),
    showInstitute: z.boolean().default(true),
    showBranchLabel: z.boolean().default(true),
    showBatchLabel: z.boolean().default(true)
  })
  .refine((data) => data.showBranch || data.showBatch, {
    message: "Select at least one ranking scope (Branch or Batch)."
  })
  .refine((data) => data.showCgpa || data.showPercentage || data.showLatest, {
    message: "Select at least one ranking metric."
  });

function isValidHost(host: string) {
  return /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host) || /^\[[0-9a-fA-F:]+\](:\d{1,5})?$/.test(host);
}

function buildPublicUrl(request: Request, token: string) {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_URL?.trim();
  if (configuredOrigin) {
    try {
      const parsed = new URL(configuredOrigin);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return `${parsed.origin}/r/${token}`;
      }
    } catch {
      // Fall through to request-derived origin
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const headerHost = request.headers.get("host")?.trim();
  const candidateHost = forwardedHost && isValidHost(forwardedHost)
    ? forwardedHost
    : headerHost && isValidHost(headerHost)
      ? headerHost
      : null;

  if (candidateHost) {
    const rawProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const isLocalHost = candidateHost.startsWith("localhost") || candidateHost.startsWith("127.0.0.1");
    const proto =
      rawProto === "http" || rawProto === "https"
        ? rawProto
        : isLocalHost
          ? "http"
          : "https";
    return `${proto}://${candidateHost}/r/${token}`;
  }

  try {
    const parsed = new URL(request.url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return `${parsed.origin}/r/${token}`;
    }
  } catch {
    // Fall through to relative path
  }

  return `/r/${token}`;
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return jsonNoStore({ error: "unauthorized" }, { status: 401 });
    }

    if (!user.dashboard_access_enabled) {
      return jsonNoStore(
        { error: "dashboard_access_disabled", message: "Your dashboard access has been disabled by the admin." },
        { status: 403 }
      );
    }

    const limit = await rateLimit(String(user.id), {
      scope: "ranking_share_get",
      limit: 60,
      windowMs: 60 * 1000
    });
    if (!limit.success) {
      return jsonNoStore(
        { error: "too_many_requests", message: "Too many requests. Please wait a moment." },
        { status: 429 }
      );
    }

    const share = await getRankingShareByUserId(user.id);
    return jsonNoStore({
      share,
      url: share?.is_active ? buildPublicUrl(request, share.token) : null
    });
  } catch (error) {
    console.error("[api/rankings/share] GET failed", error);
    return jsonNoStore(
      { error: "internal_server_error", message: "Could not load share status." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return jsonNoStore({ error: "unauthorized" }, { status: 401 });
    }

    if (!user.dashboard_access_enabled) {
      return jsonNoStore(
        { error: "dashboard_access_disabled", message: "Your dashboard access has been disabled by the admin." },
        { status: 403 }
      );
    }

    const limit = await rateLimit(String(user.id), {
      scope: "ranking_share_post",
      limit: 30,
      windowMs: 60 * 1000
    });
    if (!limit.success) {
      return jsonNoStore(
        { error: "too_many_requests", message: "Too many updates. Please wait a moment." },
        { status: 429 }
      );
    }

    const link = await getStudentLinkForUser(user.id);
    if (!link || link.status !== "linked" || !link.student_id) {
      return jsonNoStore(
        { error: "not_linked", message: "Link your student account first." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = shareSchema.safeParse(body);
    if (!parsed.success) {
      return jsonNoStore(
        { error: "invalid_payload", message: "Invalid share card settings." },
        { status: 400 }
      );
    }

    const share = await upsertRankingShare(user.id, link.student_id, parsed.data);
    return jsonNoStore({
      share,
      url: buildPublicUrl(request, share.token)
    });
  } catch (error) {
    console.error("[api/rankings/share] POST failed", error);
    return jsonNoStore(
      { error: "internal_server_error", message: "Could not enable public share link." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return jsonNoStore({ error: "unauthorized" }, { status: 401 });
    }

    if (!user.dashboard_access_enabled) {
      return jsonNoStore(
        { error: "dashboard_access_disabled", message: "Your dashboard access has been disabled by the admin." },
        { status: 403 }
      );
    }

    const limit = await rateLimit(String(user.id), {
      scope: "ranking_share_delete",
      limit: 20,
      windowMs: 60 * 1000
    });
    if (!limit.success) {
      return jsonNoStore(
        { error: "too_many_requests", message: "Too many requests. Please wait a moment." },
        { status: 429 }
      );
    }

    await revokeRankingShare(user.id);
    return jsonNoStore({ ok: true });
  } catch (error) {
    console.error("[api/rankings/share] DELETE failed", error);
    return jsonNoStore(
      { error: "internal_server_error", message: "Could not revoke share link." },
      { status: 500 }
    );
  }
}
