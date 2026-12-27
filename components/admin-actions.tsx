"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useToast } from "@/components/toast-provider";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Request failed.";
}

function useConfirmDialog() {
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [dialogState, setDialogState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialogState || !dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [dialogState]);

  async function confirm({
    title = "Confirm action",
    description,
    confirmLabel = "Continue"
  }: {
    title?: string;
    description: string;
    confirmLabel?: string;
  }) {
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setDialogState({
        title,
        description,
        confirmLabel
      });
    });
  }

  function closeWith(result: boolean) {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    resolverRef.current?.(result);
    resolverRef.current = null;
    setDialogState(null);
  }

  const dialog =
    dialogState && typeof document !== "undefined"
      ? createPortal(
          <dialog
            ref={dialogRef}
            aria-modal="true"
            aria-label={dialogState.title}
            onCancel={(event) => {
              event.preventDefault();
              closeWith(false);
            }}
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                closeWith(false);
              }
            }}
            className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-[1.5rem] border border-line bg-surface p-0 shadow-[0_28px_70px_-34px_rgba(16,32,49,0.48)] backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]"
          >
            <div className="px-5 py-5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-full bg-warning-soft p-2 text-warning">
                  <AlertCircle className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-ink">{dialogState.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate">{dialogState.description}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => closeWith(false)}
                  className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-app/60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => closeWith(true)}
                  className="rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-ink/90"
                >
                  {dialogState.confirmLabel}
                </button>
              </div>
            </div>
          </dialog>,
          document.body
        )
      : null;

  return {
    confirm,
    dialog
  };
}

function useAdminRequest() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { confirm, dialog } = useConfirmDialog();
  const [pending, setPending] = useState(false);

  async function run({
    url,
    method,
    body,
    confirmMessage,
    confirmTitle,
    confirmLabel,
    successMessage
  }: {
    url: string;
    method: "POST" | "PATCH" | "DELETE";
    body?: Record<string, unknown>;
    confirmMessage?: string;
    confirmTitle?: string;
    confirmLabel?: string;
    successMessage?: string;
  }) {
    if (confirmMessage) {
      const confirmed = await confirm({
        title: confirmTitle,
        description: confirmMessage,
        confirmLabel
      });

      if (!confirmed) {
        return false;
      }
    }

    setPending(true);

    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });

      const payload = (await response.json().catch(() => null)) as
        | { message?: string; error?: string }
        | null;

      if (!response.ok) {
        throw new Error(payload?.message ?? "Request failed.");
      }

      pushToast({
        tone: "success",
        title: successMessage ?? payload?.message ?? "Saved."
      });
      router.refresh();
      return true;
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Request failed",
        description: getErrorMessage(error)
      });
      return false;
    } finally {
      setPending(false);
    }
  }

  return { pending, run, dialog };
}

export function AdminDangerButton({
  label,
  url,
  method = "DELETE",
  confirmMessage,
  confirmTitle,
  confirmLabel,
  successMessage
}: {
  label: string;
  url: string;
  method?: "POST" | "DELETE";
  confirmMessage: string;
  confirmTitle?: string;
  confirmLabel?: string;
  successMessage?: string;
}) {
  const { pending, run, dialog } = useAdminRequest();

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run({
            url,
            method,
            confirmMessage,
            confirmTitle,
            confirmLabel,
            successMessage
          })
        }
        className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Working..." : label}</span>
      </button>
      {dialog}
    </div>
  );
}

export function AdminRuntimeControlsForm({
  initialSignupsEnabled,
  initialLinkingEnabled
}: {
  initialSignupsEnabled: boolean;
  initialLinkingEnabled: boolean;
}) {
  const [signupsEnabled, setSignupsEnabled] = useState(initialSignupsEnabled);
  const [linkingEnabled, setLinkingEnabled] = useState(initialLinkingEnabled);
  const { pending, run, dialog } = useAdminRequest();

  async function saveControls(next: {
    signupsEnabled?: boolean;
    linkingEnabled?: boolean;
  }) {
    const success = await run({
      url: "/api/admin/runtime-controls",
      method: "PATCH",
      body: next,
      successMessage: "Controls updated."
    });

    if (!success) {
      setSignupsEnabled(initialSignupsEnabled);
      setLinkingEnabled(initialLinkingEnabled);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-[1.2rem] border border-line bg-surface px-4 py-4">
          <div className="text-sm font-semibold text-ink">New signups</div>
          <p className="mt-1 text-xs leading-6 text-slate">
            Stops brand-new student accounts from registering. Existing accounts can still sign in.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || signupsEnabled}
              onClick={() => {
                setSignupsEnabled(true);
                void saveControls({ signupsEnabled: true });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-success px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              Enable
            </button>
            <button
              type="button"
              disabled={pending || !signupsEnabled}
              onClick={() => {
                setSignupsEnabled(false);
                void saveControls({ signupsEnabled: false });
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger disabled:opacity-60"
            >
              Disable
            </button>
          </div>
        </div>

        <div className="rounded-[1.2rem] border border-line bg-surface px-4 py-4">
          <div className="text-sm font-semibold text-ink">Automatic data linking</div>
          <p className="mt-1 text-xs leading-6 text-slate">
            When disabled, DOB and roll submissions stay pending until admin approval. Re-enabling will auto-link matching pending requests.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || linkingEnabled}
              onClick={() => {
                setLinkingEnabled(true);
                void saveControls({ linkingEnabled: true });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-success px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              Enable
            </button>
            <button
              type="button"
              disabled={pending || !linkingEnabled}
              onClick={() => {
                setLinkingEnabled(false);
                void saveControls({ linkingEnabled: false });
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger disabled:opacity-60"
            >
              Disable
            </button>
          </div>
        </div>
      </div>
      {dialog}
    </div>
  );
}

export function AdminUserDashboardAccessForm({
  userId,
  initialEnabled
}: {
  userId: number;
  initialEnabled: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const { pending, run, dialog } = useAdminRequest();

  async function setDashboardAccess(nextEnabled: boolean) {
    const previousEnabled = enabled;
    setEnabled(nextEnabled);
    const success = await run({
      url: `/api/admin/users/${userId}`,
      method: "PATCH",
      body: { dashboardAccessEnabled: nextEnabled },
      successMessage: nextEnabled ? "Dashboard access enabled." : "Dashboard access disabled."
    });

    if (!success) {
      setEnabled(previousEnabled);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => void setDashboardAccess(!enabled)}
          className={enabled ? "inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger disabled:opacity-60" : "inline-flex items-center gap-2 rounded-xl bg-success px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"}
        >
          {pending ? "Updating..." : enabled ? "Disable dashboard" : "Enable dashboard"}
        </button>
      </div>
      {dialog}
    </div>
  );
}

export function AdminCreateAdminForm({
  actorType,
  actorBranchName,
  availableBranches
}: {
  actorType: "main_admin" | "hod";
  actorBranchName: string | null;
  availableBranches: string[];
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [staffType, setStaffType] = useState<"hod" | "teacher" | "placement_cell">(
    actorType === "hod" ? "teacher" : "teacher"
  );
  const [branchName, setBranchName] = useState(actorType === "hod" ? actorBranchName ?? "" : "");
  const { pending, run, dialog } = useAdminRequest();
  const branchLocked = actorType === "hod";

  async function handleCreate() {
    const success = await run({
      url: "/api/admin/admins",
      method: "POST",
      body: {
        name,
        email,
        password,
        staffType,
        branchName: branchLocked ? actorBranchName : branchName
      },
      successMessage: "Staff account created."
    });

    if (success) {
      setName("");
      setEmail("");
      setPassword("");
      setStaffType(actorType === "hod" ? "teacher" : "teacher");
      setBranchName(actorType === "hod" ? actorBranchName ?? "" : "");
    }
  }

  return (
    <div className="staff-create-form">
      <div className="staff-create-fields">
        <label className="staff-create-field"><span>Staff name</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="Staff name"
          disabled={pending}
        />
        </label>
        <label className="staff-create-field"><span>Email address</span>
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="staff@glbitm.ac.in"
          disabled={pending}
        />
        </label>
        <label className="staff-create-field"><span>Temporary password</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="Temporary password"
          disabled={pending}
        />
        </label>
        <label className="staff-create-field"><span>Staff role</span>
        <select
          value={staffType}
          onChange={(event) => {
            const nextType = event.target.value as "hod" | "teacher" | "placement_cell";
            setStaffType(nextType);
            if (nextType === "placement_cell" && !branchLocked) {
              setBranchName("");
            }
          }}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          disabled={pending || actorType === "hod"}
        >
          {actorType === "main_admin" ? <option value="hod">HOD</option> : null}
          <option value="teacher">Teacher</option>
          {actorType === "main_admin" ? <option value="placement_cell">Placement cell</option> : null}
        </select>
        </label>
        <label className="staff-create-field"><span>Branch</span>
        <select
          value={branchLocked ? actorBranchName ?? "" : branchName}
          onChange={(event) => setBranchName(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          disabled={pending || branchLocked || staffType === "placement_cell"}
        >
          <option value="">{staffType === "placement_cell" ? "No branch scope" : "Select branch"}</option>
          {availableBranches.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        </label>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={handleCreate}
        className="staff-create-submit"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Creating..." : actorType === "hod" ? "Create teacher" : "Create staff account"}</span>
      </button>
      {dialog}
    </div>
  );
}

export function AdminStaffProfileForm({
  userId,
  initialStaffType,
  initialBranchName,
  initialStatus,
  availableBranches
}: {
  userId: number;
  initialStaffType: "hod" | "teacher" | "placement_cell";
  initialBranchName: string | null;
  initialStatus: "active" | "suspended";
  availableBranches: string[];
}) {
  const [staffType, setStaffType] = useState(initialStaffType);
  const [branchName, setBranchName] = useState(initialBranchName ?? "");
  const [status, setStatus] = useState(initialStatus);
  const { pending, run, dialog } = useAdminRequest();
  const normalizedInitialBranch = initialStaffType === "placement_cell" ? "" : (initialBranchName ?? "");
  const normalizedBranch = staffType === "placement_cell" ? "" : branchName;
  const changed =
    staffType !== initialStaffType ||
    normalizedBranch !== normalizedInitialBranch ||
    status !== initialStatus;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        <label className="block space-y-1">
          <span className="block text-xs font-medium text-slate">Staff role</span>
          <select
            value={staffType}
            onChange={(event) => {
              const nextType = event.target.value as "hod" | "teacher" | "placement_cell";
              setStaffType(nextType);
              if (nextType === "placement_cell") {
                setBranchName("");
              }
            }}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
            disabled={pending}
          >
            <option value="hod">HOD</option>
            <option value="teacher">Teacher</option>
            <option value="placement_cell">Placement cell</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="block text-xs font-medium text-slate">Branch</span>
          <select
            value={branchName}
            onChange={(event) => setBranchName(event.target.value)}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
            disabled={pending || staffType === "placement_cell"}
          >
            <option value="">{staffType === "placement_cell" ? "No branch scope" : "Select branch"}</option>
            {availableBranches.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="block text-xs font-medium text-slate">Status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as "active" | "suspended")}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
            disabled={pending}
          >
            <option value="active">active</option>
            <option value="suspended">suspended</option>
          </select>
        </label>
      </div>
      <button
        type="button"
        disabled={pending || !changed}
        onClick={() =>
          run({
            url: `/api/admin/admins/${userId}`,
            method: "PATCH",
            body: { staffType, branchName, status },
            successMessage: "Staff profile updated."
          })
        }
        className="inline-flex items-center gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Saving..." : "Save staff access"}</span>
      </button>
      {dialog}
    </div>
  );
}

export function AdminStaffPasswordForm({
  userId,
  email
}: {
  userId: number;
  email: string;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { pending, run, dialog } = useAdminRequest();

  const passwordInputId = `staff-new-password-${userId}`;
  const confirmInputId = `staff-confirm-password-${userId}`;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    const success = await run({
      url: `/api/admin/admins/${userId}/password`,
      method: "PATCH",
      body: { password },
      successMessage: "Staff password updated."
    });

    if (success) {
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        type="email"
        name="username"
        value={email}
        readOnly
        autoComplete="username"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={passwordInputId} className="block text-xs font-medium text-slate">
            New password
          </label>
          <div className="relative">
            <input
              id={passwordInputId}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError(null);
              }}
              className="w-full rounded-xl border border-line bg-surface py-2 pl-3 pr-10 text-sm text-ink"
              placeholder="Min 8 characters"
              autoComplete="new-password"
              disabled={pending}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate hover:text-ink"
              aria-label={showPassword ? "Hide new password" : "Show new password"}
              disabled={pending}
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <div className="space-y-1">
          <label htmlFor={confirmInputId} className="block text-xs font-medium text-slate">
            Confirm password
          </label>
          <div className="relative">
            <input
              id={confirmInputId}
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (error) setError(null);
              }}
              className="w-full rounded-xl border border-line bg-surface py-2 pl-3 pr-10 text-sm text-ink"
              placeholder="Re-enter password"
              autoComplete="new-password"
              disabled={pending}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((value) => !value)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate hover:text-ink"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              disabled={pending}
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
      {error ? <p className="text-xs font-medium text-danger" role="alert">{error}</p> : null}
      <button
        type="submit"
        disabled={pending || !password || !confirmPassword}
        className="inline-flex items-center gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Updating..." : "Update password"}</span>
      </button>
      {dialog}
    </form>
  );
}

export function AdminLinkForm({
  linkId,
  initialRollNo,
  initialDob,
  initialStatus
}: {
  linkId: number;
  initialRollNo: string;
  initialDob: string;
  initialStatus: string;
}) {
  const [rollNo, setRollNo] = useState(initialRollNo);
  const [dob, setDob] = useState(initialDob);
  const [status, setStatus] = useState(initialStatus);
  const { pending, run, dialog } = useAdminRequest();
  const changed = rollNo !== initialRollNo || dob !== initialDob || status !== initialStatus;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        <input
          value={rollNo}
          onChange={(event) => setRollNo(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="Roll no"
          disabled={pending}
        />
        <input
          value={dob}
          onChange={(event) => setDob(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="DOB"
          disabled={pending}
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          disabled={pending}
        >
          <option value="linked">linked</option>
          <option value="pending_data">pending_data</option>
          <option value="rejected">rejected</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending || !changed}
          onClick={() =>
            run({
              url: `/api/admin/links/${linkId}`,
              method: "PATCH",
              body: { rollNo, dob, status },
              successMessage: "Link updated."
            })
          }
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          <span>{pending ? "Saving..." : "Save link"}</span>
        </button>
        <AdminDangerButton
          label="Delete link"
          url={`/api/admin/links/${linkId}`}
          confirmMessage="Delete this student link?"
          confirmTitle="Delete link"
          successMessage="Link deleted."
        />
      </div>
      {dialog}
    </div>
  );
}

export function AdminDataRequestForm({
  requestId,
  initialRollNo,
  initialDob,
  initialStatus,
  initialNotes
}: {
  requestId: number;
  initialRollNo: string;
  initialDob: string;
  initialStatus: string;
  initialNotes: string | null;
}) {
  const [rollNo, setRollNo] = useState(initialRollNo);
  const [dob, setDob] = useState(initialDob);
  const [status, setStatus] = useState(initialStatus);
  const [notes, setNotes] = useState(initialNotes ?? "");
  const { pending, run, dialog } = useAdminRequest();

  async function submit(action: "save" | "approve" | "reject") {
    await run({
      url: `/api/admin/data-requests/${requestId}`,
      method: "PATCH",
      body: { rollNo, dob, status, notes, action },
      confirmMessage: action === "approve" ? "Approve this request and link the student record?" : undefined,
      confirmTitle: action === "approve" ? "Approve request" : undefined,
      confirmLabel: action === "approve" ? "Approve and link" : undefined,
      successMessage:
        action === "approve" ? "Request approved and linked." : action === "reject" ? "Request rejected." : "Request saved."
    });
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        <input
          value={rollNo}
          onChange={(event) => setRollNo(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="Roll no"
          disabled={pending}
        />
        <input
          value={dob}
          onChange={(event) => setDob(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="DOB"
          disabled={pending}
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          disabled={pending}
        >
          <option value="pending">pending</option>
          <option value="approved">approved</option>
          <option value="rejected">rejected</option>
        </select>
      </div>
      <textarea
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        className="min-h-20 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
        placeholder="Notes"
        disabled={pending}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("save")}
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          <span>{pending ? "Saving..." : "Save request"}</span>
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("approve")}
          className="inline-flex items-center gap-2 rounded-xl bg-success px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          <span>Approve & link</span>
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("reject")}
          className="inline-flex items-center gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-sm font-semibold text-warning disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          <span>Reject</span>
        </button>
        <AdminDangerButton
          label="Delete request"
          url={`/api/admin/data-requests/${requestId}`}
          confirmMessage="Delete this data request?"
          confirmTitle="Delete request"
          successMessage="Data request deleted."
        />
      </div>
      {dialog}
    </div>
  );
}

export function AdminStudentAttachForm({ studentId }: { studentId: number }) {
  const [appUserId, setAppUserId] = useState("");
  const [dob, setDob] = useState("");
  const { pending, run, dialog } = useAdminRequest();

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        <input
          value={appUserId}
          onChange={(event) => setAppUserId(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="App user ID"
          disabled={pending}
        />
        <input
          value={dob}
          onChange={(event) => setDob(event.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          placeholder="DOB to store"
          disabled={pending}
        />
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run({
            url: `/api/admin/students/${studentId}/link`,
            method: "POST",
            body: { appUserId: Number(appUserId), dob },
            confirmMessage: "Attach this student to the specified app user?",
            confirmTitle: "Attach student",
            confirmLabel: "Attach",
            successMessage: "Student attached."
          })
        }
        className="inline-flex items-center gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Linking..." : "Attach to app user"}</span>
      </button>
      {dialog}
    </div>
  );
}

export function RankingRebuildButton() {
  const [passingYear, setPassingYear] = useState("");
  const { pending, run, dialog } = useAdminRequest();
  const { pushToast } = useToast();

  async function rebuildBatch() {
    const parsedPassingYear = Number.parseInt(passingYear.trim(), 10);
    if (!Number.isInteger(parsedPassingYear)) {
      pushToast({
        tone: "error",
        title: "Passing year required",
        description: "Enter a valid batch year like 2027 before running a targeted rebuild."
      });
      return;
    }

    await run({
      url: "/api/admin/maintenance/rebuild-rankings",
      method: "POST",
      body: { passingYear: parsedPassingYear },
      confirmMessage: `Rebuild ranking rows and linked app snapshots for Batch ${parsedPassingYear} only?`,
      confirmTitle: "Rebuild batch ranking cache",
      confirmLabel: "Rebuild batch",
      successMessage: `Batch ${parsedPassingYear} ranking cache rebuilt.`
    });
  }

  return (
    <div className="space-y-3">
      <input
        value={passingYear}
        onChange={(event) => setPassingYear(event.target.value)}
        className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
        placeholder="Passing year for targeted rebuild, e.g. 2027"
        disabled={pending}
        inputMode="numeric"
      />
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => void rebuildBatch()}
          className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          <span>{pending ? "Rebuilding..." : "Rebuild one batch"}</span>
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run({
              url: "/api/admin/maintenance/rebuild-rankings",
              method: "POST",
              confirmMessage: "Rebuild the entire student ranking cache for every batch?",
              confirmTitle: "Rebuild ranking cache",
              confirmLabel: "Rebuild all",
              successMessage: "Full ranking cache rebuilt."
            })
          }
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          <span>{pending ? "Rebuilding..." : "Rebuild all batches"}</span>
        </button>
      </div>
      {dialog}
    </div>
  );
}

export function DashboardCacheRebuildButton() {
  const { pending, run, dialog } = useAdminRequest();

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run({
            url: "/api/admin/maintenance/dashboard-cache/rebuild",
            method: "POST",
            confirmMessage: "Rebuild full app snapshot rows for all currently linked students?",
            confirmTitle: "Rebuild app snapshot cache",
            confirmLabel: "Rebuild",
            successMessage: "App snapshot cache rebuilt."
          })
        }
        className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Rebuilding..." : "Rebuild app snapshot cache"}</span>
      </button>
      {dialog}
    </div>
  );
}

export function DashboardCacheClearButton() {
  const { pending, run, dialog } = useAdminRequest();

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run({
            url: "/api/admin/maintenance/dashboard-cache/clear",
            method: "POST",
            confirmMessage: "Clear all stored app snapshot cache rows?",
            confirmTitle: "Clear app snapshot cache",
            confirmLabel: "Clear cache",
            successMessage: "App snapshot cache cleared."
          })
        }
        className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Clearing..." : "Clear app snapshot cache"}</span>
      </button>
      {dialog}
    </div>
  );
}
export function AuthCleanupButton() {
  const { pending, run, dialog } = useAdminRequest();

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run({
            url: "/api/admin/maintenance/auth-cleanup",
            method: "POST",
            confirmMessage: "Permanently delete ALL users who signed up over 48 hours ago but haven't verified their email?",
            confirmTitle: "Purge unverified accounts",
            confirmLabel: "Purge accounts",
            successMessage: "Purge complete."
          })
        }
        className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        <span>{pending ? "Purging..." : "Purge unverified accounts (48h+)"}</span>
      </button>
      {dialog}
    </div>
  );
}
