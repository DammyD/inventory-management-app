"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";

export function ChangePasswordForm() {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (newPassword.length < 8) {
      setMessage({ ok: false, text: "The new password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ ok: false, text: "The new passwords don't match." });
      return;
    }

    setPending(true);
    setMessage(null);
    const res = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);

    if (res.error) {
      setMessage({ ok: false, text: res.error.message || "Could not change the password." });
      return;
    }
    form.reset();
    setMessage({ ok: true, text: "Password changed. Other devices have been signed out." });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-sm space-y-4">
      <label className="block space-y-1 text-sm">
        <span>Current password</span>
        <PasswordInput name="currentPassword" required />
      </label>
      <label className="block space-y-1 text-sm">
        <span>New password</span>
        <PasswordInput name="newPassword" minLength={8} required />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Confirm new password</span>
        <PasswordInput name="confirmPassword" minLength={8} required />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Change password"}
      </Button>
      {message && (
        <p className={message.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
          {message.text}
        </p>
      )}
    </form>
  );
}