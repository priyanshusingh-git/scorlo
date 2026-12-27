import { headers } from "next/headers";
import { jsonNoStore } from "@/lib/api-response";
import { ZodError, z } from "zod";
import { getCurrentSessionUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limiter";
import {
  StudentLinkConflictError,
  StudentLinkEmailRequiredError,
  StudentLinkLockedError,
  StudentLinkVerificationError,
  linkStudentRecord
} from "@/lib/queries/student-link";

const linkSchema = z.object({
  rollNo: z.string().trim().min(8).max(32),
  dob: z.string().regex(/^\d{2}-\d{2}-\d{4}$/),
  enrollmentNo: z.string().trim().min(8).max(32).optional()
});

export async function POST(request: Request) {
  const user = await getCurrentSessionUser();

  if (!user) {
    return jsonNoStore({ error: "unauthorized" }, { status: 401 });
  }

  if (user.role !== "student") {
    return jsonNoStore(
      { error: "forbidden", message: "Only student accounts can link academic records." },
      { status: 403 }
    );
  }

  try {
    const head = await headers();
    const forwardedFor = head.get("x-forwarded-for");
    const ip = forwardedFor?.split(",")[0]?.trim() || head.get("x-real-ip") || "anonymous";

    const [userLimit, ipLimit] = await Promise.all([
      rateLimit(String(user.id), {
        scope: "student_link_user",
        limit: 8,
        windowMs: 15 * 60 * 1000
      }),
      rateLimit(ip, {
        scope: "student_link_ip",
        limit: 15,
        windowMs: 15 * 60 * 1000
      })
    ]);

    if (!userLimit.success || !ipLimit.success) {
      return jsonNoStore(
        {
          error: "too_many_requests",
          message: "Too many link attempts. Please wait a few minutes before trying again."
        },
        { status: 429 }
      );
    }

    const body = linkSchema.parse(await request.json());
    const result = await linkStudentRecord({
      appUserId: user.id,
      userEmail: user.email,
      emailVerified: user.email_verified,
      rollNo: body.rollNo,
      dob: body.dob,
      enrollmentNo: body.enrollmentNo ?? null
    });

    return jsonNoStore({
      ok: true,
      link: result.link,
      needsEnrollment: result.needsEnrollment ?? false,
      attemptsLeft: result.attemptsLeft,
      locked: result.locked ?? false,
      message: result.message
    });
  } catch (error: unknown) {
    console.error("[api/link-student] error", error);

    if (error instanceof ZodError) {
      return jsonNoStore(
        {
          error: "invalid_request",
          message: "Enter a valid roll number, date of birth, and (if requested) enrollment number."
        },
        { status: 400 }
      );
    }

    if (error instanceof StudentLinkEmailRequiredError) {
      return jsonNoStore(
        { error: "college_email_required", message: error.message },
        { status: 403 }
      );
    }

    if (error instanceof StudentLinkLockedError) {
      return jsonNoStore(
        {
          error: "account_locked",
          message: error.message,
          attemptsLeft: 0,
          locked: true
        },
        { status: 423 }
      );
    }

    if (error instanceof StudentLinkVerificationError) {
      return jsonNoStore(
        {
          error: "verification_failed",
          message: error.message,
          attemptsLeft: error.attemptsLeft,
          locked: error.locked
        },
        { status: error.locked ? 423 : 400 }
      );
    }

    if (error instanceof StudentLinkConflictError) {
      return jsonNoStore(
        {
          error: "student_link_conflict",
          message: error.message,
          pendingAdmin: error.pendingAdmin
        },
        { status: 409 }
      );
    }

    const isProd = process.env.NODE_ENV === "production";
    return jsonNoStore(
      {
        error: "internal_server_error",
        message: "An unexpected error occurred while linking your academic record.",
        details: isProd ? undefined : error instanceof Error ? error.message : "Unknown error",
        stack: isProd ? undefined : error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}
