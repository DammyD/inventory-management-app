"use client";

import { useActionState } from "react";
import { recordMovement } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Option = { id: number; label: string };

export function RecordMovementForm({ options }: { options: Option[] }) {
  const [state, formAction, pending] = useActionState(recordMovement, null);

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <select
        name="variantId"
        required
        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        name="reason"
        required
        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
      >
        <option value="PURCHASE">Purchase (stock in)</option>
        <option value="SALE">Sale (stock out)</option>
        <option value="RETURN">Return (stock in)</option>
        <option value="DAMAGE">Damage (stock out)</option>
      </select>
      <Input name="quantity" type="number" min={1} step={1} required className="w-24" />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Record"}
      </Button>
      {state && (
        <p className={state.ok ? "w-full text-sm text-green-600" : "w-full text-sm text-destructive"}>
          {state.message}
        </p>
      )}
    </form>
  );
}