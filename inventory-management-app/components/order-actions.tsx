"use client";

import { useActionState } from "react";
import { advanceOrder, cancelOrder } from "@/app/(app)/orders/actions";
import { Button } from "@/components/ui/button";

const nextLabel = {
  PAID: "Mark packed",
  PACKED: "Mark shipped",
  SHIPPED: "Mark delivered",
} as const;

const pickupLabel = {
  PAID: "Mark packed",
  PACKED: "Mark ready for pickup",
  SHIPPED: "Mark collected",
} as const;

type Props = {
  orderId: number;
  status: string;
  canCancel: boolean;
  isPickup: boolean;
};

export function OrderActions({ orderId, status, canCancel, isPickup }: Props) {
  const [advanceState, advanceAction, advancing] = useActionState(advanceOrder, null);
  const [cancelState, cancelAction, cancelling] = useActionState(cancelOrder, null);

  const label = (isPickup ? pickupLabel : nextLabel)[status as keyof typeof nextLabel];
  const cancellable = canCancel && (status === "PAID" || status === "PACKED");

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        {label && (
          <form action={advanceAction}>
            <input type="hidden" name="id" value={orderId} />
            <input type="hidden" name="from" value={status} />
            <Button type="submit" size="sm" disabled={advancing}>
              {advancing ? "Saving..." : label}
            </Button>
          </form>
        )}
        {cancellable && (
          <form action={cancelAction}>
            <input type="hidden" name="id" value={orderId} />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={cancelling}
              onClick={(e) => {
                if (!window.confirm(`Cancel order #${orderId} and return its items to stock?`)) {
                  e.preventDefault();
                }
              }}
            >
              {cancelling ? "Cancelling..." : "Cancel"}
            </Button>
          </form>
        )}
      </div>
      {advanceState && !advanceState.ok && (
        <span className="text-xs text-destructive">{advanceState.message}</span>
      )}
      {cancelState && !cancelState.ok && (
        <span className="text-xs text-destructive">{cancelState.message}</span>
      )}
    </div>
  );
}