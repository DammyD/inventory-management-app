"use client";

import { useActionState } from "react";
import { updateProduct } from "@/app/(app)/products/actions";
import { TYPES } from "@/components/product-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  product: {
    id: number;
    brand: string;
    name: string;
    type: string;
    priceNaira: number;
    imageUrl: string | null;
  };
};

export function EditProductForm({ product }: Props) {
  const [state, formAction, pending] = useActionState(updateProduct, null);

  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <input type="hidden" name="id" value={product.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Brand</span>
          <Input name="brand" defaultValue={product.brand} required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Name</span>
          <Input name="name" defaultValue={product.name} required />
        </label>
        <label className="space-y-1 text-sm">
          <span>Type</span>
          <select
            name="type"
            defaultValue={product.type}
            required
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>Price (naira)</span>
          <Input
            name="price"
            type="number"
            min={1}
            step="0.01"
            defaultValue={product.priceNaira}
            required
          />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span>Image URL (optional)</span>
        <Input name="imageUrl" type="url" defaultValue={product.imageUrl ?? ""} />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save changes"}
      </Button>
      {state && (
        <p className={state.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
          {state.message}
        </p>
      )}
    </form>
  );
}