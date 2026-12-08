"use client";

import { useActionState } from "react";
import { resetUserPassword, setUserActive } from "@/app/(app)/users/actions";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";

type Props = {
  userId: string;
  banned: boolean;
  isSelf: boolean;
};

export function UserActions({ userId, banned, isSelf }: Props) {
  const [activeState, activeAction, activePending] = useActionState(setUserActive, null);
  const [resetState, resetAction, resetPending] = useActionState(resetUserPassword, null);

  if (isSelf) {
    return <span className="text-xs text-muted-foreground">This is you</span>;
  }

  return (
    <div className="flex flex-col gap-2">
      <form action={activeAction}>
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="intent" value={banned ? "reactivate" : "deactivate"} />
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={activePending}
          onClick={(e) => {
            if (
              !banned &&
              !window.confirm(
                "Deactivate this account? They will be signed out and unable to sign in."
              )
            ) {
              e.preventDefault();
            }
          }}
        >
          {banned ? "Reactivate" : "Deactivate"}
        </Button>
      </form>

      <details>
        <summary className="cursor-pointer text-xs text-muted-foreground">Reset password</summary>
        <form action={resetAction} className="mt-2 flex items-center gap-2">
          <input type="hidden" name="userId" value={userId} />
          <div className="w-56">
            <PasswordInput
              name="newPassword"
              placeholder="New temporary password"
              minLength={8}
              required
            />
          </div>
          <Button type="submit" size="sm" disabled={resetPending}>
            Set
          </Button>
        </form>
      </details>

      {activeState && (
        <span className={activeState.ok ? "text-xs text-green-600" : "text-xs text-destructive"}>
          {activeState.message}
        </span>
      )}
      {resetState && (
        <span className={resetState.ok ? "text-xs text-green-600" : "text-xs text-destructive"}>
          {resetState.message}
        </span>
      )}
    </div>
  );
}