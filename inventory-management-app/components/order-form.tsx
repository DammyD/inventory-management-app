"use client";

import { useActionState, useState } from "react";
import { createOrder } from "@/app/(app)/orders/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Option = { id: number; label: string };

export function OrderForm({ options }: { options: Option[] }) {
  const [state, formAction, pending] = useActionState(createOrder, null);
  const [rows, setRows] = useState<number[]>([0]);

  return (
    <form action={formAction} className="max-w-2xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Customer name</span>
          <Input name="customerName" required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Phone</span>
          <Input name="customerPhone" required />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>Delivery address</span>
          <Input name="deliveryAddress" required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Delivery channel</span>
          <Input name="deliveryChannel" required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Payment reference (optional)</span>
          <Input name="paymentRef" />
        </label>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Items</p>
        {rows.map((key) => (
          <div key={key} className="flex items-center gap-2">
            <select
              name="variantId"
              required
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <Input
              name="quantity"
              type="number"
              min={1}
              step={1}
              defaultValue={1}
              required
              className="w-20"
            />
            {rows.length > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRows((r) => r.filter((k) => k !== key))}
              >
                Remove
              </Button>
            )}
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows((r) => [...r, Math.max(...r) + 1])}
        >
          Add another item
        </Button>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Recording..." : "Record order"}
      </Button>
      {state && (
        <p className={state.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
          {state.message}
        </p>
      )}
    </form>
  );
}