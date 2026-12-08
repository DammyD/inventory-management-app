"use client";

import { useActionState } from "react";
import { updateWaitlistStatus } from "@/app/(app)/waitlist/actions";
import { Button } from "@/components/ui/button";

export function WaitlistActions({ id, status }: { id: number; status: string }) {
  const [state, formAction, pending] = useActionState(updateWaitlistStatus, null);

  if (status === "CLOSED") return null;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        {status === "WAITING" && (
          <form action={formAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="intent" value="notify" />
            <Button type="submit" size="sm" disabled={pending}>
              Mark notified
            </Button>
          </form>
        )}
        <form action={formAction}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="intent" value="close" />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            Close
          </Button>
        </form>
      </div>
      {state && !state.ok && <span className="text-xs text-destructive">{state.message}</span>}
    </div>
  );
}