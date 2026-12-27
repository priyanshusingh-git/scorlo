import "server-only";

import { getAppRuntimeControls } from "@/lib/app-runtime-controls";
import { getSql } from "@/lib/db";
import { encryptDob } from "@/lib/dob-crypto";
import { prisma } from "@/lib/prisma";
import { deleteDashboardCacheForStudent } from "@/lib/queries/dashboard";

export const MAX_FAILED_LINK_ATTEMPTS = 3;
const COLLEGE_EMAIL_DOMAIN = "@glbitm.ac.in";

export type StudentLinkState = {
  student_link_id: number | null;
  status: "linked" | "pending_data" | "rejected" | null;
  roll_no: string | null;
  student_id: number | null;
  locked?: boolean;
  attempts_left?: number;
};

export type LinkStudentResult = {
  link: StudentLinkState | null;
  message: string;
  needsEnrollment?: boolean;
  attemptsLeft?: number;
  locked?: boolean;
};

type StudentRow = {
  id: number;
  roll_no: string;
  enrollment_no: string | null;
  admission_no: string | null;
  email: string | null;
};

export class StudentLinkConflictError extends Error {
  pendingAdmin: boolean;

  constructor(message: string, pendingAdmin = true) {
    super(message);
    this.name = "StudentLinkConflictError";
    this.pendingAdmin = pendingAdmin;
  }
}

export class StudentLinkEmailRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StudentLinkEmailRequiredError";
  }
}

export class StudentLinkLockedError extends Error {
  attemptsLeft = 0;
  locked = true;

  constructor(
    message = "Too many incorrect attempts. Your account is locked and requires admin verification."
  ) {
    super(message);
    this.name = "StudentLinkLockedError";
  }
}

export class StudentLinkVerificationError extends Error {
  attemptsLeft: number;
  locked: boolean;

  constructor(message: string, attemptsLeft: number, locked: boolean) {
    super(message);
    this.name = "StudentLinkVerificationError";
    this.attemptsLeft = attemptsLeft;
    this.locked = locked;
  }
}

function toStudentLinkState(link: {
  id: bigint;
  status: string;
  rollNo: string;
  studentId: bigint | null;
}): StudentLinkState {
  return {
    student_link_id: Number(link.id),
    status: link.status as StudentLinkState["status"],
    roll_no: link.rollNo,
    student_id: link.studentId === null ? null : Number(link.studentId)
  };
}

function normalizeId(value: string) {
  return value.trim().toUpperCase();
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function extractAdmissionNoFromEmail(email: string) {
  const localPart = email.split("@")[0]?.trim() ?? "";
  return localPart ? localPart.toUpperCase().slice(0, 32) : null;
}

async function findStudentByRollNo(rollNo: string): Promise<StudentRow | null> {
  const sql = getSql();
  const studentRows = (await sql`
    SELECT id, roll_no, enrollment_no, admission_no, email
    FROM students
    WHERE UPPER(roll_no) = ${rollNo}
    LIMIT 1
  `) as StudentRow[];

  return studentRows[0] ?? null;
}

async function ensurePendingDataRequest({
  appUserId,
  rollNo,
  dob,
  notes
}: {
  appUserId: number;
  rollNo: string;
  dob: string;
  notes?: string;
}) {
  const existingPendingRequest = await prisma.dataRequest.findFirst({
    where: {
      appUserId: BigInt(appUserId),
      rollNo,
      status: "pending"
    },
    select: { id: true, notes: true }
  });

  if (!existingPendingRequest) {
    await prisma.dataRequest.create({
      data: {
        appUserId: BigInt(appUserId),
        rollNo,
        dob: encryptDob(dob),
        status: "pending",
        notes: notes ?? null
      }
    });
  } else if (notes && !existingPendingRequest.notes) {
    await prisma.dataRequest.update({
      where: { id: existingPendingRequest.id },
      data: { notes, updatedAt: new Date() }
    });
  }
}

async function recordFailedAttempt({
  appUserId,
  rollNo,
  dob,
  reason
}: {
  appUserId: number;
  rollNo: string;
  dob: string;
  reason: string;
}): Promise<{ attemptsLeft: number; locked: boolean }> {
  const now = new Date();
  const updated = await prisma.studentLinkAttempt.upsert({
    where: { appUserId: BigInt(appUserId) },
    create: {
      appUserId: BigInt(appUserId),
      failedAttempts: 1,
      lockedAt: null,
      lastAttemptAt: now,
      lastRollNo: rollNo,
      updatedAt: now
    },
    update: {
      failedAttempts: { increment: 1 },
      lastAttemptAt: now,
      lastRollNo: rollNo,
      updatedAt: now
    },
    select: {
      failedAttempts: true,
      lockedAt: true
    }
  });

  const isLocked = updated.failedAttempts >= MAX_FAILED_LINK_ATTEMPTS || updated.lockedAt !== null;
  if (isLocked && updated.lockedAt === null) {
    await prisma.studentLinkAttempt.update({
      where: { appUserId: BigInt(appUserId) },
      data: { lockedAt: now, updatedAt: now }
    });
    await ensurePendingDataRequest({
      appUserId,
      rollNo,
      dob,
      notes: `Locked after ${MAX_FAILED_LINK_ATTEMPTS} failed verification attempts (${reason}).`
    });
  }

  return {
    attemptsLeft: Math.max(0, MAX_FAILED_LINK_ATTEMPTS - updated.failedAttempts),
    locked: isLocked
  };
}

export async function getStudentLinkAttemptState(appUserId: number) {
  const row = await prisma.studentLinkAttempt.findUnique({
    where: { appUserId: BigInt(appUserId) },
    select: { failedAttempts: true, lockedAt: true }
  });
  const failed = row?.failedAttempts ?? 0;
  const locked = Boolean(row?.lockedAt) || failed >= MAX_FAILED_LINK_ATTEMPTS;
  return {
    failedAttempts: failed,
    attemptsLeft: Math.max(0, MAX_FAILED_LINK_ATTEMPTS - failed),
    locked
  };
}

export async function getStudentLinkForUser(appUserId: number): Promise<StudentLinkState | null> {
  const [link, attempt] = await Promise.all([
    prisma.studentLink.findUnique({
      where: { appUserId: BigInt(appUserId) },
      select: {
        id: true,
        status: true,
        rollNo: true,
        studentId: true
      }
    }),
    prisma.studentLinkAttempt.findUnique({
      where: { appUserId: BigInt(appUserId) },
      select: {
        failedAttempts: true,
        lockedAt: true,
        lastRollNo: true
      }
    })
  ]);

  const failedAttempts = attempt?.failedAttempts ?? 0;
  const isLocked = Boolean(attempt?.lockedAt) || failedAttempts >= MAX_FAILED_LINK_ATTEMPTS;
  const attemptsLeft = Math.max(0, MAX_FAILED_LINK_ATTEMPTS - failedAttempts);

  if (link?.status === "linked") {
    return {
      ...toStudentLinkState(link),
      locked: false,
      attempts_left: MAX_FAILED_LINK_ATTEMPTS
    };
  }

  if (isLocked) {
    return {
      student_link_id: link ? Number(link.id) : null,
      status: "pending_data",
      roll_no: link?.rollNo ?? attempt?.lastRollNo ?? null,
      student_id: null,
      locked: true,
      attempts_left: 0
    };
  }

  if (!link) return null;

  return {
    ...toStudentLinkState(link),
    locked: false,
    attempts_left: attemptsLeft
  };
}

export async function linkStudentRecord({
  appUserId,
  userEmail,
  emailVerified,
  rollNo: rawRollNo,
  dob,
  enrollmentNo: rawEnrollmentNo
}: {
  appUserId: number;
  userEmail: string;
  emailVerified: boolean;
  rollNo: string;
  dob: string;
  enrollmentNo?: string | null;
}): Promise<LinkStudentResult> {
  const rollNo = normalizeId(rawRollNo);
  const enrollmentNo = rawEnrollmentNo ? normalizeId(rawEnrollmentNo) : null;
  const normalizedEmail = normalizeEmail(userEmail);

  if (!emailVerified || !normalizedEmail.endsWith(COLLEGE_EMAIL_DOMAIN)) {
    throw new StudentLinkEmailRequiredError(
      `Please sign in with your verified ${COLLEGE_EMAIL_DOMAIN} college email to link your academic record.`
    );
  }

  const attemptState = await getStudentLinkAttemptState(appUserId);
  if (attemptState.locked) {
    throw new StudentLinkLockedError();
  }

  const controls = await getAppRuntimeControls();
  const existingLink = await prisma.studentLink.findUnique({
    where: { appUserId: BigInt(appUserId) },
    select: {
      studentId: true,
      status: true
    }
  });

  if (existingLink?.status === "linked") {
    throw new StudentLinkConflictError(
      "Your account is already linked to a student record.",
      false
    );
  }

  const student = await findStudentByRollNo(rollNo);

  // Case C: roll number not in students table yet -> queue for admin review
  if (!student) {
    const link = await prisma.studentLink.upsert({
      where: { appUserId: BigInt(appUserId) },
      create: {
        appUserId: BigInt(appUserId),
        studentId: null,
        rollNo,
        dob: encryptDob(dob),
        status: "pending_data"
      },
      update: {
        studentId: null,
        rollNo,
        dob: encryptDob(dob),
        status: "pending_data",
        updatedAt: new Date()
      },
      select: {
        id: true,
        status: true,
        rollNo: true,
        studentId: true
      }
    });

    await ensurePendingDataRequest({
      appUserId,
      rollNo,
      dob,
      notes: "Roll number not found in students database."
    });

    if (existingLink?.studentId) {
      await deleteDashboardCacheForStudent(Number(existingLink.studentId));
    }

    return {
      link: toStudentLinkState(link),
      message:
        "We could not find a matching student record for this roll number. Your account is under admin verification."
    };
  }

  // Enforce strict 1-to-1 lock before revealing or checking verification method
  const [existingRollClaim, existingStudentClaim] = await Promise.all([
    prisma.studentLink.findUnique({
      where: { rollNo: student.roll_no },
      select: { appUserId: true }
    }),
    prisma.studentLink.findUnique({
      where: { studentId: BigInt(student.id) },
      select: { appUserId: true }
    })
  ]);

  if (
    (existingRollClaim && existingRollClaim.appUserId !== BigInt(appUserId)) ||
    (existingStudentClaim && existingStudentClaim.appUserId !== BigInt(appUserId))
  ) {
    const now = new Date();
    await prisma.studentLinkAttempt.upsert({
      where: { appUserId: BigInt(appUserId) },
      create: {
        appUserId: BigInt(appUserId),
        failedAttempts: MAX_FAILED_LINK_ATTEMPTS,
        lockedAt: now,
        lastAttemptAt: now,
        lastRollNo: student.roll_no,
        updatedAt: now
      },
      update: {
        lockedAt: now,
        lastAttemptAt: now,
        lastRollNo: student.roll_no,
        updatedAt: now
      }
    });
    await ensurePendingDataRequest({
      appUserId,
      rollNo: student.roll_no,
      dob,
      notes: "Attempted to link a student record that is already linked to another account."
    });
    throw new StudentLinkConflictError(
      "This student record is already linked to another account. Your request has been sent for admin verification.",
      true
    );
  }

  const storedEmail = student.email ? normalizeEmail(student.email) : null;
  let verificationMethod: "college_email" | "enrollment_match";
  let shouldBackfillStudentEmail = false;

  if (storedEmail) {
    // Case A: student has college email in DB -> STRICT match, NO enrollment fallback
    if (normalizedEmail !== storedEmail) {
      const failure = await recordFailedAttempt({
        appUserId,
        rollNo: student.roll_no,
        dob,
        reason: "email mismatch"
      });
      const message = failure.locked
        ? "Details do not match our records. Maximum attempts reached — admin verification is required."
        : `Details do not match our records. ${failure.attemptsLeft} ${failure.attemptsLeft === 1 ? "attempt" : "attempts"} left.`;
      throw new StudentLinkVerificationError(message, failure.attemptsLeft, failure.locked);
    }
    verificationMethod = "college_email";
  } else {
    // Case B: student has NO email in DB -> require enrollment_no match
    if (!enrollmentNo) {
      return {
        link: null,
        needsEnrollment: true,
        attemptsLeft: attemptState.attemptsLeft,
        locked: false,
        message:
          "Please enter your enrollment number to verify this roll number."
      };
    }

    const storedEnrollment = student.enrollment_no ? normalizeId(student.enrollment_no) : null;
    if (!storedEnrollment || enrollmentNo !== storedEnrollment) {
      const failure = await recordFailedAttempt({
        appUserId,
        rollNo: student.roll_no,
        dob,
        reason: "enrollment mismatch"
      });
      const message = failure.locked
        ? "Details do not match our records. Maximum attempts reached — admin verification is required."
        : `Details do not match our records. ${failure.attemptsLeft} ${failure.attemptsLeft === 1 ? "attempt" : "attempts"} left.`;
      throw new StudentLinkVerificationError(message, failure.attemptsLeft, failure.locked);
    }

    verificationMethod = "enrollment_match";
    shouldBackfillStudentEmail = true;
  }

  if (!controls.linkingEnabled) {
    const link = await prisma.studentLink.upsert({
      where: { appUserId: BigInt(appUserId) },
      create: {
        appUserId: BigInt(appUserId),
        studentId: null,
        rollNo: student.roll_no,
        dob: encryptDob(dob),
        status: "pending_data",
        verificationMethod
      },
      update: {
        studentId: null,
        rollNo: student.roll_no,
        dob: encryptDob(dob),
        status: "pending_data",
        verificationMethod,
        updatedAt: new Date()
      },
      select: {
        id: true,
        status: true,
        rollNo: true,
        studentId: true
      }
    });

    await ensurePendingDataRequest({
      appUserId,
      rollNo: student.roll_no,
      dob,
      notes: "Linking is currently disabled by admin."
    });

    return {
      link: toStudentLinkState(link),
      message:
        "Your academic details were verified. Linking is currently disabled, so your profile will stay pending until the admin approves it or re-enables linking."
    };
  }

  // Atomic transaction to prevent race conditions on 1-to-1 linking
  const now = new Date();
  const admissionNoFromEmail = shouldBackfillStudentEmail
    ? extractAdmissionNoFromEmail(normalizedEmail)
    : null;

  const link = await prisma.$transaction(async (tx) => {
    const raceRoll = await tx.studentLink.findUnique({
      where: { rollNo: student.roll_no },
      select: { appUserId: true }
    });
    if (raceRoll && raceRoll.appUserId !== BigInt(appUserId)) {
      throw new StudentLinkConflictError(
        "This student record is already linked to another account. Your request has been sent for admin verification.",
        true
      );
    }

    const raceStudent = await tx.studentLink.findUnique({
      where: { studentId: BigInt(student.id) },
      select: { appUserId: true }
    });
    if (raceStudent && raceStudent.appUserId !== BigInt(appUserId)) {
      throw new StudentLinkConflictError(
        "This student record is already linked to another account. Your request has been sent for admin verification.",
        true
      );
    }

    if (shouldBackfillStudentEmail) {
      await tx.students.update({
        where: { id: BigInt(student.id) },
        data: {
          email: normalizedEmail,
          ...(student.admission_no ? {} : admissionNoFromEmail ? { admission_no: admissionNoFromEmail } : {}),
          updated_at: now
        }
      });
    }

    const savedLink = await tx.studentLink.upsert({
      where: { appUserId: BigInt(appUserId) },
      create: {
        appUserId: BigInt(appUserId),
        studentId: BigInt(student.id),
        rollNo: student.roll_no,
        dob: encryptDob(dob),
        status: "linked",
        verificationMethod
      },
      update: {
        studentId: BigInt(student.id),
        rollNo: student.roll_no,
        dob: encryptDob(dob),
        status: "linked",
        verificationMethod,
        updatedAt: now
      },
      select: {
        id: true,
        status: true,
        rollNo: true,
        studentId: true
      }
    });

    await tx.studentLinkAttempt.deleteMany({
      where: { appUserId: BigInt(appUserId) }
    });

    await tx.dataRequest.deleteMany({
      where: {
        appUserId: BigInt(appUserId),
        rollNo: student.roll_no
      }
    });

    return savedLink;
  });

  if (existingLink?.studentId && Number(existingLink.studentId) !== student.id) {
    await deleteDashboardCacheForStudent(Number(existingLink.studentId));
  }

  return {
    link: toStudentLinkState(link),
    message: "Academic record verified and linked successfully."
  };
}
