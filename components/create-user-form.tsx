"use client";

import { useActionState } from "react";
import { createStaffUser } from "@/app/(app)/users/actions";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CreateUserForm() {
  const [state, formAction, pending] = useActionState(createStaffUser, null);

  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Full name</span>
          <Input name="name" required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Email</span>
          <Input name="email" type="email" required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Temporary password</span>
          <PasswordInput name="password" minLength={8} required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Role</span>
          <select
            name="role"
            defaultValue="staff"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating..." : "Create account"}
      </Button>
      {state && (
        <p className={state.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
          {state.message}
        </p>
      )}
    </form>
  );
}