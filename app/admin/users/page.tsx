import { Suspense } from "react";
import {
  AdminDangerButton,
  AdminDataRequestForm,
  AdminLinkForm,
  AdminRuntimeControlsForm,
  AdminUserDashboardAccessForm
} from "@/components/admin-actions";
import { AdminSectionFallback } from "@/components/admin-stream-fallback";
import { StatusBadge } from "@/components/status-badge";
import { UserDirectory } from "@/components/user-directory";
import { AppSettingsDialog } from "@/components/app-settings-dialog";
import { parseUserDirectoryFilters } from "@/lib/user-directory-filters";
import { getAppRuntimeControls } from "@/lib/app-runtime-controls";
import { requireMainAdminSession } from "@/lib/auth/admin";
import { searchAdminUsers } from "@/lib/queries/admin";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminUsersPage({ searchParams }: PageProps) {
  await requireMainAdminSession();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const rawPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 1000000) : 1;
  const rawSize = typeof params.size === "string" ? Number(params.size) : 10;
  const pageSize = [10, 20, 50, 100].includes(rawSize) ? rawSize : 10;
  const filters = parseUserDirectoryFilters(params);
  const usersPromise = searchAdminUsers({ query, role: "student", page, pageSize, filters });
  const controlsPromise = getAppRuntimeControls();

  return (
    <div className="admin-users-page">
      <header className="admin-staff-header">
        <div className="admin-overview-header"><h1>Users</h1></div>
        <Suspense fallback={<button type="button" className="app-settings-trigger" disabled>Loading...</button>}>
          <AppControlsSection controlsPromise={controlsPromise} />
        </Suspense>
      </header>

      <Suspense fallback={<AdminSectionFallback title="Updated users" description="" rows={4} />}>
        <UpdatedUsersList usersPromise={usersPromise} page={page} pageSize={pageSize} query={query} filters={filters} />
      </Suspense>
    </div>
  );
}

async function AppControlsSection({
  controlsPromise
}: {
  controlsPromise: ReturnType<typeof getAppRuntimeControls>;
}) {
  const controls = await controlsPromise;

  return (
    <AppSettingsDialog>
      <div className="user-controls-badges">
        <StatusBadge tone={controls.signupsEnabled ? "success" : "danger"}>
          Signups {controls.signupsEnabled ? "enabled" : "disabled"}
        </StatusBadge>
        <StatusBadge tone={controls.linkingEnabled ? "success" : "warning"}>
          Linking {controls.linkingEnabled ? "enabled" : "pending approval"}
        </StatusBadge>
      </div>
      <AdminRuntimeControlsForm
        initialSignupsEnabled={controls.signupsEnabled}
        initialLinkingEnabled={controls.linkingEnabled}
      />
    </AppSettingsDialog>
  );
}

async function UpdatedUsersList({
  usersPromise,
  page,
  pageSize,
  query,
  filters
}: {
  usersPromise: ReturnType<typeof searchAdminUsers>;
  page: number;
  pageSize: number;
  query: string;
  filters: import("@/lib/user-directory-filters").UserDirectoryFilters;
}) {
  const users = await usersPromise;

  const entries = users.map((user) => ({
    id: user.id,
    name: user.student_name ?? user.display_name ?? user.email,
    email: user.email,
    roll: user.link_roll_no,
    linkStatus: user.link_status,
    verified: user.email_verified,
    dashboardEnabled: user.dashboard_access_enabled,
    overview: <AdminUserDashboardAccessForm userId={user.id} initialEnabled={user.dashboard_access_enabled} />,
    academic: user.student_link_id || user.latest_request_id ? (
      <>
        {user.student_link_id ? (
          <div className="user-manage-subsection">
            <h4>Student link</h4>
            <AdminLinkForm
              linkId={user.student_link_id}
              initialRollNo={user.link_roll_no ?? ""}
              initialDob={user.link_dob ?? ""}
              initialStatus={user.link_status ?? "pending_data"}
            />
          </div>
        ) : null}
        {user.latest_request_id ? (
          <div className="user-manage-subsection">
            <h4>Verification request</h4>
            <AdminDataRequestForm
              requestId={user.latest_request_id}
              initialRollNo={user.latest_request_roll_no ?? user.link_roll_no ?? ""}
              initialDob={user.latest_request_dob ?? user.link_dob ?? ""}
              initialStatus={user.latest_request_status ?? "pending"}
              initialNotes={user.latest_request_notes}
            />
          </div>
        ) : null}
      </>
    ) : null,
    accountActions: (
      <AdminDangerButton
        label="Delete user"
        url={`/api/admin/users/${user.id}`}
        confirmMessage={`Delete user ${user.email}? This will cascade linked app-owned rows.`}
        successMessage="User deleted."
      />
    )
  }));

  return <UserDirectory entries={entries} page={page} pageSize={pageSize} initialQuery={query} filters={filters} total={users[0]?.total_count ?? 0} />;
}
