"use client";

import { useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { StudentSupportForm } from "@/components/student-support-form";

export function SupportNewRequest() {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const close = () => dialog.current?.close();
    window.addEventListener("student-support-issues:refresh", close);
    return () => window.removeEventListener("student-support-issues:refresh", close);
  }, []);
  return <>
    <button ref={trigger} type="button" className="support-send" onClick={() => dialog.current?.showModal()}>
      <Plus size={18} aria-hidden="true" /> New request
    </button>
    <dialog ref={dialog} className="support-thread-dialog" aria-label="New support request" onClose={() => trigger.current?.focus()}>
      <div className="support-thread-header">
        <div><h2>New support request</h2></div>
        <button type="button" aria-label="Close request" onClick={() => dialog.current?.close()}><X size={20} /></button>
      </div>
      <div className="support-thread-body"><StudentSupportForm /></div>
    </dialog>
  </>;
}
