"use client";

import { useActionState } from "react";
import { addWaitlistEntry } from "@/app/(app)/waitlist/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Option = { id: number; label: string };

const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

export function WaitlistForm({ options }: { options: Option[] }) {
  const [state, formAction, pending] = useActionState(addWaitlistEntry, null);

  return (
    <form action={formAction} className="max-w-3xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>Item they wanted</span>
          <select name="variantId" required className={selectClass}>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>Customer name</span>
          <Input name="customerName" required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Phone</span>
          <Input name="customerPhone" required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Quantity</span>
          <Input name="quantity" type="number" min={1} step={1} defaultValue={1} required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Amount refunded in naira (optional)</span>
          <Input name="refund" type="number" min={0} step="0.01" />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>Note (optional)</span>
          <Input name="note" />
        </label>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Add to waitlist"}
      </Button>
      {state && (
        <p className={state.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
          {state.message}
        </p>
      )}
    </form>
  );
}