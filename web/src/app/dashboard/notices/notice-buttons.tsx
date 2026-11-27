"use client";

import { useState, useTransition } from "react";
import { EyeOff, Trash2 } from "lucide-react";
import type { ActionResult } from "@/components/forms";
import { Modal } from "@/components/modal";
import { deleteNotice, expireNotice } from "./actions";

export function NoticeActions({ id, title, active }: { id: string; title: string; active: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string>();
  const [confirm, setConfirm] = useState(false);
  const run = (fn: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setMsg(r.error);
      if (r.ok) after?.();
    });
  return (
    <span className="flex flex-wrap items-center justify-end gap-1.5">
      {active && (
        <button type="button" disabled={pending} onClick={() => run(() => expireNotice(id))} className="btn-ghost h-8 px-2 text-xs" title="এখনই সরিয়ে দিন">
          <EyeOff className="size-3.5" /> সরান
        </button>
      )}
      <button type="button" onClick={() => setConfirm(true)} className="btn-ghost h-8 px-2 text-xs text-danger" title="মুছুন">
        <Trash2 className="size-3.5" /> মুছুন
      </button>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="নোটিশ মুছবেন?" description={title} width="max-w-md">
        <p className="text-sm text-slate">এটি স্থায়ীভাবে মুছে যাবে। শুধু লুকাতে চাইলে ‘সরান’ ব্যবহার করুন।</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setConfirm(false)} className="btn-outline">ফিরে যান</button>
          <button type="button" disabled={pending} onClick={() => run(() => deleteNotice(id), () => setConfirm(false))} className="btn-primary bg-danger hover:bg-danger/90">
            হ্যাঁ, মুছে দিন
          </button>
        </div>
      </Modal>
      {msg && <span role="alert" className="w-full text-right text-xs text-danger">{msg}</span>}
    </span>
  );
}
