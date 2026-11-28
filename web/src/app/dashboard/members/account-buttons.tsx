"use client";

import { Trash2, Unlink } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { deleteAccount, unlinkAccount } from "./actions";

export function AccountButtons({ userId, email, member }: { userId: string; email: string; member: string | null }) {
  return (
    <span className="flex flex-wrap items-center justify-end gap-1.5">
      {member && (
        <ActionButton
          run={() => unlinkAccount(userId)}
          confirm={`${email} লগইনটি ‘${member}’ প্রোফাইল থেকে আলাদা করা হবে। লগইন থাকবে, তবে নামটি আবার বেছে নিতে হবে।`}
          confirmLabel="হ্যাঁ, আলাদা করুন"
          className="btn-ghost h-8 px-2 text-xs"
          title="প্রোফাইল থেকে আলাদা করুন"
        >
          <Unlink className="size-3.5" /> আলাদা করুন
        </ActionButton>
      )}
      <ActionButton
        run={() => deleteAccount(userId)}
        confirm={`${email} অ্যাকাউন্টটি স্থায়ীভাবে মুছে যাবে — আর লগইন করা যাবে না। মেসের পুরোনো হিসাব থেকে যাবে, নামটি আবার খালি হবে। এটা ফেরানো যাবে না।`}
        confirmLabel="হ্যাঁ, মুছে ফেলুন"
        className="btn-ghost h-8 px-2 text-xs text-danger"
        title="অ্যাকাউন্ট মুছুন"
      >
        <Trash2 className="size-3.5" /> মুছুন
      </ActionButton>
    </span>
  );
}
