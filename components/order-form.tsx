"use client";

import { startTransition, useActionState, useState } from "react";
import { createOrder, type OrderFormState } from "@/app/(app)/orders/actions";
import { naira } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Option = { id: number; label: string; priceKobo: number };
type Row = { key: number; sent: string; requested: string };

const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const OTHER_CHANNEL = "__other__";

export function OrderForm({ options, channels }: { options: Option[]; channels: string[] }) {
  const firstId = options[0] ? String(options[0].id) : "";
  const [rows, setRows] = useState<Row[]>([{ key: 0, sent: firstId, requested: "" }]);
  const [formKey, setFormKey] = useState(0);
  const [channelChoice, setChannelChoice] = useState("");
  const priceById = new Map(options.map((o) => [String(o.id), o.priceKobo]));

  const [state, formAction, pending] = useActionState(
    async (prev: OrderFormState, formData: FormData) => {
      const result = await createOrder(prev, formData);
      if (result?.ok) {
        setRows([{ key: 0, sent: firstId, requested: "" }]);
        setFormKey((k) => k + 1);
        setChannelChoice("");
      }
      return result;
    },
    null
  );

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  }

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  return (
    <form key={formKey} onSubmit={handleSubmit} className="max-w-3xl space-y-6">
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
          <span>Delivery address (not needed for pickup)</span>
          <Input name="deliveryAddress" />
        </label>
        <label className="space-y-1 text-sm">
          <span>Delivery channel</span>
          <select
            value={channelChoice}
            onChange={(e) => setChannelChoice(e.target.value)}
            required
            className={selectClass}
          >
            <option value="">Choose a channel</option>
            {channels.map((channel) => (
              <option key={channel} value={channel}>
                {channel}
              </option>
            ))}
            <option value={OTHER_CHANNEL}>Other, type a new one</option>
          </select>
          {channelChoice === OTHER_CHANNEL ? (
            <Input name="deliveryChannel" placeholder="Courier name" required />
          ) : (
            <input type="hidden" name="deliveryChannel" value={channelChoice} />
          )}
        </label>
        <label className="space-y-1 text-sm">
          <span>Payment reference (optional)</span>
          <Input name="paymentRef" />
        </label>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Items</p>
        {rows.map((row) => {
          const sentPrice = priceById.get(row.sent);
          const requestedPrice = row.requested ? priceById.get(row.requested) : undefined;
          const diff =
            row.requested &&
              row.requested !== row.sent &&
              sentPrice !== undefined &&
              requestedPrice !== undefined
              ? sentPrice - requestedPrice
              : 0;

          return (
            <div key={row.key} className="space-y-2 rounded-md border p-3">
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-48 flex-1 space-y-1 text-xs">
                  <span>Item sent</span>
                  <select
                    name="variantId"
                    required
                    value={row.sent}
                    onChange={(e) => updateRow(row.key, { sent: e.target.value })}
                    className={selectClass}
                  >
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="min-w-48 flex-1 space-y-1 text-xs">
                  <span>Substituted for (optional)</span>
                  <select
                    name="requestedVariantId"
                    value={row.requested}
                    onChange={(e) => updateRow(row.key, { requested: e.target.value })}
                    className={selectClass}
                  >
                    <option value="">Not a substitution</option>
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span>Qty</span>
                  <Input
                    name="quantity"
                    type="number"
                    min={1}
                    step={1}
                    defaultValue={1}
                    required
                    className="w-20"
                  />
                </label>
                {rows.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
                  >
                    Remove
                  </Button>
                )}
              </div>
              {diff > 0 && (
                <p className="text-xs text-amber-600">
                  The item sent costs {naira.format(diff / 100)} more than the one requested. Tell
                  the customer, and enter any extra they pay in the price adjustment below.
                </p>
              )}
              {diff < 0 && (
                <p className="text-xs text-muted-foreground">
                  The item sent costs {naira.format(-diff / 100)} less than the one requested. If
                  you refund the difference, enter it as a negative price adjustment below.
                </p>
              )}
            </div>
          );
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setRows((r) => [
              ...r,
              { key: Math.max(...r.map((x) => x.key)) + 1, sent: firstId, requested: "" },
            ])
          }
        >
          Add another item
        </Button>
      </div>

      <label className="block max-w-xs space-y-1 text-sm">
        <span>Price adjustment in naira (optional)</span>
        <Input name="priceAdjustment" type="number" step="0.01" />
        <span className="block text-xs text-muted-foreground">
          Positive if the customer paid extra for a pricier substitute, negative if you refunded
          part of the payment.
        </span>
      </label>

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