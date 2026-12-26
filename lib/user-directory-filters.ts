export const USER_LINK_FILTERS = ["linked", "pending_data", "rejected", "no_link"] as const;
export const USER_VERIFICATION_FILTERS = ["verified", "unverified"] as const;
export const USER_DASHBOARD_FILTERS = ["enabled", "disabled"] as const;

export type UserDirectoryFilters = {
  link: string;
  verification: string;
  dashboard: string;
};

export function parseUserDirectoryFilters(params: Record<string, string | string[] | undefined>): UserDirectoryFilters {
  const pick = (value: string | string[] | undefined, options: readonly string[]) =>
    typeof value === "string" && options.includes(value) ? value : "";
  return {
    link: pick(params.link, USER_LINK_FILTERS),
    verification: pick(params.verification, USER_VERIFICATION_FILTERS),
    dashboard: pick(params.dashboard, USER_DASHBOARD_FILTERS)
  };
}
