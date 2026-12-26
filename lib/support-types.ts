export const SUPPORT_TYPES = ["wrong_data", "missing_record", "link_problem", "account_issue", "other"] as const;
export const SUPPORT_STATUSES = ["open", "in_progress", "waiting", "resolved", "dismissed"] as const;
export const SUPPORT_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type SupportIssueType = (typeof SUPPORT_TYPES)[number];
export type SupportIssueStatus = (typeof SUPPORT_STATUSES)[number];
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const supportTypeLabels: Record<SupportIssueType, string> = {
  wrong_data: "Incorrect data", missing_record: "Missing record", link_problem: "Link problem",
  account_issue: "Account issue", other: "Other"
};
export const supportStatusLabels: Record<SupportIssueStatus, string> = {
  open: "Open", in_progress: "In progress", waiting: "Awaiting student",
  resolved: "Resolved", dismissed: "Dismissed"
};

export type SupportMessage = {
  id: number;
  body: string;
  visibility: "public" | "internal";
  author_role: "student" | "admin";
  author_name: string | null;
  created_at: string;
};

export type SupportThread = {
  id: number;
  title: string;
  description: string;
  issue_type: SupportIssueType;
  status: SupportIssueStatus;
  priority: SupportPriority;
  created_at: string;
  updated_at: string;
  assigned_name: string | null;
  messages: SupportMessage[];
};
