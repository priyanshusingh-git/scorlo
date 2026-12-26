"use client";

import { useRef } from "react";
import { Plus, X } from "lucide-react";

export function StaffCreateDialog({ label, children }: { label: string; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" className="staff-create-trigger" onClick={() => dialog.current?.showModal()}>
        <Plus size={17} aria-hidden="true" /> {label}
      </button>
      <dialog
        ref={dialog}
        className="staff-manage-dialog"
        aria-label={label}
        onClose={() => trigger.current?.focus()}
      >
        <div className="staff-dialog-heading">
          <h2>{label}</h2>
          <button type="button" className="staff-dialog-close" aria-label="Close dialog" onClick={() => dialog.current?.close()}>
            <X size={19} />
          </button>
        </div>
        <div className="staff-dialog-body">{children}</div>
      </dialog>
    </>
  );
}
