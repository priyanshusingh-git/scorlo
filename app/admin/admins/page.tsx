import { Suspense } from "react";
import { StaffCreateDialog } from "@/components/staff-create-dialog";
import { StaffDirectorySearch } from "@/components/staff-directory-search";
import {
  AdminCreateAdminForm,
  AdminDangerButton,
  AdminStaffPasswordForm,
  AdminStaffProfileForm
} from "@/components/admin-actions";
import { AdminSectionFallback } from "@/components/admin-stream-fallback";
import { SectionBlock } from "@/components/section-block";
import { isMainAdminUser, requireAdminSession } from "@/lib/auth/admin";
import { getAvailableAdminBranches, searchAdminAccounts } from "@/lib/queries/admin";
import { isHodStaff } from "@/lib/staff-access";

export default async function AdminAccountsPage() {
  const admin = await requireAdminSession();
  const isMainAdmin = isMainAdminUser(admin);
  const isHod = isHodStaff(admin);

  if (!isMainAdmin && !isHod) {
    return (
      <SectionBlock title="Staff directory">
        <p className="text-sm text-slate">Your role has read-only access to student records only.</p>
      </SectionBlock>
    );
  }

  const actorType = admin.staff_profile.staff_type as "main_admin" | "hod";
  const adminsPromise = searchAdminAccounts({ query: "" });
  const branchesPromise = getAvailableAdminBranches();

  return (
    <div className="admin-staff-page">
      <header className="admin-staff-header">
        <div className="admin-overview-header"><h1>Staff</h1></div>
        <Suspense fallback={<button type="button" className="staff-create-trigger" disabled>Loading...</button>}>
          <CreateStaffSection
            branchesPromise={branchesPromise}
            actorType={actorType}
            actorBranchName={admin.staff_profile.branch_name}
          />
        </Suspense>
      </header>

      <Suspense
        fallback={
          <AdminSectionFallback
            title={isMainAdmin ? "Staff directory" : "Branch teachers"}
            description=""
            rows={3}
          />
        }
      >
        <AdminAccountsList
          adminsPromise={adminsPromise}
          branchesPromise={branchesPromise}
          currentAdminId={admin.id}
          actorType={actorType}
          actorBranchName={admin.staff_profile.branch_name}
        />
      </Suspense>
    </div>
  );
}

async function CreateStaffSection({
  branchesPromise,
  actorType,
  actorBranchName
}: {
  branchesPromise: ReturnType<typeof getAvailableAdminBranches>;
  actorType: "main_admin" | "hod";
  actorBranchName: string | null;
}) {
  const branches = await branchesPromise;

  return (
    <StaffCreateDialog label={actorType === "hod" ? "Create teacher" : "Create staff"}>
      <AdminCreateAdminForm
        actorType={actorType}
        actorBranchName={actorBranchName}
        availableBranches={branches}
      />
    </StaffCreateDialog>
  );
}

async function AdminAccountsList({
  adminsPromise,
  branchesPromise,
  currentAdminId,
  actorType,
  actorBranchName
}: {
  adminsPromise: ReturnType<typeof searchAdminAccounts>;
  branchesPromise: ReturnType<typeof getAvailableAdminBranches>;
  currentAdminId: number;
  actorType: "main_admin" | "hod";
  actorBranchName: string | null;
}) {
  const [admins, branches] = await Promise.all([adminsPromise, branchesPromise]);
  const visibleAccounts =
    actorType === "main_admin"
      ? admins
      : admins.filter(
          (account) =>
            account.staff_type === "teacher" &&
            account.branch_name === actorBranchName
        );

  const entries = visibleAccounts.map((account) => {
    const canManage = actorType === "main_admin" && !account.is_main_admin;
    return {
      id: account.id,
      name: account.display_name ?? "Staff account",
      email: account.email,
      role: account.is_main_admin ? "Main admin" : account.staff_type === "placement_cell" ? "Placement cell" : account.staff_type.toUpperCase(),
      branch: account.branch_name,
      status: account.status,
      verified: account.email_verified,
      current: account.id === currentAdminId,
      canManage,
      overview: canManage ? (
        <AdminStaffProfileForm
          userId={account.id}
          initialStaffType={account.staff_type === "main_admin" ? "placement_cell" : account.staff_type}
          initialBranchName={account.branch_name}
          initialStatus={account.status === "suspended" ? "suspended" : "active"}
          availableBranches={branches}
        />
      ) : undefined,
      security: canManage ? (
        <AdminStaffPasswordForm
          userId={account.id}
          email={account.email}
        />
      ) : undefined,
      accountActions: canManage ? (
        <AdminDangerButton
          label="Delete staff account"
          url={`/api/admin/users/${account.id}`}
          confirmMessage={`Delete staff account ${account.display_name ?? account.email}?`}
          successMessage="Staff account deleted."
        />
      ) : undefined
    };
  });

  return (
    <section className="admin-staff-directory">
      <StaffDirectorySearch entries={entries} />
    </section>
  );
}
