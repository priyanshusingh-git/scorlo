"use client";

import * as Accordion from "@radix-ui/react-accordion";
import { BookOpen, ChevronDown } from "lucide-react";
import type { DashboardPayload } from "@/lib/queries/dashboard";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";

function formatSubjectDisplayMarks(subject: DashboardPayload["semesters"][number]["subjects"][number]) {
  const isClearedBack = subject.status_label === "Cleared" || subject.status_label === "Grace clear";
  const rawBack = subject.back_paper?.trim() || "";
  const backNumericMatch = rawBack.match(/^\d+/);
  const backScore = backNumericMatch ? Number(backNumericMatch[0]) : null;

  if (!isClearedBack) {
    return {
      total: subject.total_marks !== null ? String(subject.total_marks) : "--",
      external: subject.external_marks !== null ? String(subject.external_marks) : "--"
    };
  }

  if (backScore !== null) {
    const extLabel = `${backScore}*`;
    const totalValue =
      subject.internal_marks !== null ? subject.internal_marks + backScore : subject.total_marks;
    return {
      total: totalValue !== null ? `${totalValue}*` : "--",
      external: extLabel
    };
  }

  return {
    total: subject.total_marks !== null ? `${subject.total_marks}*` : "--",
    external: subject.external_marks !== null ? String(subject.external_marks) : "--"
  };
}

export function SemesterCards({ semesters }: { semesters: DashboardPayload["semesters"] }) {
  return (
    <Accordion.Root type="single" collapsible className="student-semesters">
      {semesters.map((semester) => (
        <Accordion.Item
          key={semester.id}
          value={`semester-${semester.semester_no}`}
          className="student-semester"
        >
          <Accordion.Header>
            <Accordion.Trigger className="student-semester-trigger group">
              <span className="student-semester-icon" aria-hidden="true"><BookOpen size={20} /></span>
              <span className="student-semester-heading">
                <span className="student-semester-title">Semester {semester.semester_no}</span>
                <span className="student-semester-marks">
                  {semester.total_marks_obtained ?? "--"}{semester.max_marks !== null ? ` / ${semester.max_marks}` : ""} marks
                  {semester.percentage ? ` · ${semester.percentage}%` : ""}
                </span>
              </span>
              <span className="student-semester-summary">
                <span className="student-semester-sgpa"><small>SGPA</small> {semester.sgpa ?? "--"}</span>
                <StatusBadge tone={semester.status_badge_tone}>{semester.status_badge_label}</StatusBadge>
              </span>
              <ChevronDown className="student-semester-chevron group-data-[state=open]:rotate-180" aria-hidden="true" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="student-semester-content">
            {semester.subjects.length === 0 ? (
              <p className="text-sm text-slate">Subject marks are unavailable.</p>
            ) : (
              <div className="student-subjects">
                {semester.subjects.map((subject) => {
                  const displayMarks = formatSubjectDisplayMarks(subject);
                  return (
                    <div key={subject.id} className="student-subject">
                      <div className="student-subject-main">
                        <div className="student-subject-code">{subject.code ?? "Subject"}</div>
                        <div className="student-subject-name">{subject.name ?? "Untitled subject"}</div>
                      </div>
                      <div className="student-subject-score">
                        <strong>{displayMarks.total}</strong>
                        <span>Grade {subject.grade ?? "--"}</span>
                      </div>
                      <div className="student-subject-details">
                        <span>Internal {subject.internal_marks ?? "--"}</span>
                        <span>External {displayMarks.external}</span>
                        <span className={cn("font-semibold", subject.status_class_name)}>{subject.status_label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
