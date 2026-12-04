"use client";

import { useActionState } from "react";
import { archiveProduct } from "@/app/(app)/products/actions";
import { Button } from "@/components/ui/button";

export function ArchiveProductButton({ productId }: { productId: number }) {
  const [state, formAction, pending] = useActionState(archiveProduct, null);

  return (
    <form action={formAction} className="inline-flex flex-col gap-1">
      <input type="hidden" name="id" value={productId} />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Archiving..." : "Archive"}
      </Button>
      {state && !state.ok && (
        <span className="text-xs text-destructive">{state.message}</span>
      )}
    </form>
  );
}