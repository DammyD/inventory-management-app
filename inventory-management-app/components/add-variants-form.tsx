"use client";

import { useActionState } from "react";
import { addVariants } from "@/app/(app)/products/actions";
import { VariantGrid } from "@/components/variant-grid";
import { Button } from "@/components/ui/button";

export function AddVariantsForm({
  productId,
  existing,
}: {
  productId: number;
  existing: string[];
}) {
  const [state, formAction, pending] = useActionState(addVariants, null);

  return (
    <form key={existing.join(",")} action={formAction} className="space-y-4">
      <input type="hidden" name="productId" value={productId} />
      <VariantGrid existing={existing} />
      <Button type="submit" disabled={pending}>
        {pending ? "Adding..." : "Add variants"}
      </Button>
      {state && (
        <p className={state.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
          {state.message}
        </p>
      )}
    </form>
  );
}