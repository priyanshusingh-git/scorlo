import fs from "fs";
import path from "path";

// Load all env variables from .env.local
try {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const envContent = fs.readFileSync(envPath, "utf-8");
  const lines = envContent.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    let val = trimmed.slice(index + 1).trim();
    if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
    val = val.replace(/\\n/g, "\n");
    process.env[key] = val;
  }
} catch (e) {
  console.error("Could not read .env.local", e);
}

import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";

async function main() {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  try {
    const student = await prisma.students.findUnique({
      where: { roll_no: "2501921540317" },
      include: {
        student_metrics: true,
        result_sessions: {
          include: {
            semester_results: {
              include: {
                subject_results: true
              },
              orderBy: { semester_no: "asc" }
            }
          },
          orderBy: { session_id: "desc" }
        }
      }
    });

    if (!student) {
      console.log("No student found with roll no 2501921540317");
      return;
    }

    console.log("=== STUDENT INFO ===");
    console.log({
      name: student.name,
      roll_no: student.roll_no,
      enrollment_no: student.enrollment_no,
      branch: student.branch_name,
      course: student.course_name,
      institute: student.institute_name,
      passing_year: student.passing_year,
      metrics: student.student_metrics
    });

    console.log("\n=== SESSIONS & SEMESTERS ===");
    for (const session of student.result_sessions) {
      console.log(`\nSession: ${session.session_id} (${session.session_type})`);
      console.log(`  marks_obtained: ${session.marks_obtained}, marks_maximum: ${session.marks_maximum}`);
      for (const sem of session.semester_results) {
        const creditSubjects = sem.subject_results.filter(s => s.type === "Theory" || s.type === "Practical");
        const maxMarks = creditSubjects.length * 100;
        const pct = sem.total_marks_obtained && maxMarks > 0
          ? ((sem.total_marks_obtained / maxMarks) * 100).toFixed(2)
          : null;
        console.log(`  Sem ${sem.semester_no}: SGPA=${sem.sgpa}, marks=${sem.total_marks_obtained}/${maxMarks} (${pct}%), status=${sem.result_status}, subjects=${sem.subject_results.length}`);
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main();
