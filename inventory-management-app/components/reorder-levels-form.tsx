"use client";

import { useActionState, useRef, useState } from "react";
import { updateReorderLevels } from "@/app/(app)/products/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type VariantRow = {
  id: number;
  color: string;
  size: number;
  sku: string;
  onHand: number;
  reorderLevel: number;
};

export function ReorderLevelsForm({
  productId,
  variants,
}: {
  productId: number;
  variants: VariantRow[];
}) {
  const [state, formAction, pending] = useActionState(updateReorderLevels, null);
  const [bulk, setBulk] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  function applyToAll() {
    if (bulk.trim() === "") return;
    formRef.current
      ?.querySelectorAll<HTMLInputElement>('input[name^="reorder:"]')
      .forEach((input) => {
        input.value = bulk;
      });
  }

  return (
    <form
      key={variants.map((v) => v.reorderLevel).join(",")}
      ref={formRef}
      action={formAction}
      className="space-y-4"
    >
      <input type="hidden" name="productId" value={productId} />

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="number"
          min={0}
          step={1}
          value={bulk}
          onChange={(e) => setBulk(e.target.value)}
          placeholder="e.g. 3"
          className="w-24"
        />
        <Button type="button" variant="outline" size="sm" onClick={applyToAll}>
          Apply to all
        </Button>
        <span className="text-xs text-muted-foreground">
          Flagged as low when stock is at or below this number.
        </span>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Color</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>SKU</TableHead>
            <TableHead>On hand</TableHead>
            <TableHead>Reorder level</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {variants.map((v) => (
            <TableRow key={v.id}>
              <TableCell>{v.color}</TableCell>
              <TableCell>{v.size}</TableCell>
              <TableCell>{v.sku}</TableCell>
              <TableCell>{v.onHand}</TableCell>
              <TableCell>
                <Input
                  name={`reorder:${v.id}`}
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={v.reorderLevel}
                  required
                  className="w-20"
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save reorder levels"}
      </Button>
      {state && (
        <p className={state.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
          {state.message}
        </p>
      )}
    </form>
  );
}