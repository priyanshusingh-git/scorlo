"use client";

import { useRef } from "react";
import { Settings2, X } from "lucide-react";

export function AppSettingsDialog({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" className="app-settings-trigger" aria-label="App settings" title="App settings" onClick={() => dialog.current?.showModal()}>
        <Settings2 size={18} aria-hidden="true" /><span>App settings</span>
      </button>
      <dialog ref={dialog} className="staff-manage-dialog" aria-label="App settings" onClose={() => trigger.current?.focus()}>
        <div className="staff-dialog-heading">
          <h2>App settings</h2>
          <button type="button" className="staff-dialog-close" aria-label="Close app settings" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </div>
        <div className="staff-dialog-body">{children}</div>
      </dialog>
    </>
  );
}
