"use client";

import { useActionState } from "react";
import { createProduct } from "@/app/(app)/products/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VariantGrid } from "@/components/variant-grid";

// const COLORS = ["black", "beige", "brown", "white"];
// const SIZES = [38, 39, 40, 41, 42];
export const TYPES = ["sandal", "slipper", "heel", "sneaker", "other"];

export function ProductForm() {
    const [state, formAction, pending] = useActionState(createProduct, null);

    return (
        <form action={formAction} className="max-w-xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                    <span>Brand</span>
                    <Input name="brand" required />
                </label>
                <label className="space-y-1 text-sm">
                    <span>Name</span>
                    <Input name="name" required />
                </label>
                <label className="space-y-1 text-sm">
                    <span>Type</span>
                    <select
                        name="type"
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
                    <Input name="price" type="number" min={1} step="0.01" required />
                </label>
            </div>

            <label className="block space-y-1 text-sm">
                <span>Image URL (optional)</span>
                <Input name="imageUrl" type="url" />
            </label>

            {/* <div className="space-y-2 text-sm">
                <p className="font-medium">Stock per color and size</p>
                <p className="text-muted-foreground">
                    Leave a cell empty if you don&apos;t stock it. Enter 0 to create it with no stock yet.
                </p>
                <div className="overflow-x-auto">
                    <table className="border-separate border-spacing-2">
                        <thead>
                            <tr>
                                <th></th>
                                {SIZES.map((size) => (
                                    <th key={size} className="font-medium">
                                        {size}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {COLORS.map((color) => (
                                <tr key={color}>
                                    <td className="pr-2 font-medium">{color}</td>
                                    {SIZES.map((size) => (
                                        <td key={size}>
                                            <Input
                                                name={`qty:${color}:${size}`}
                                                type="number"
                                                min={0}
                                                step={1}
                                                className="w-16"
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div> */}
            <VariantGrid />

            <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : "Create product"}
            </Button>

            {state && (
                <p className={state.ok ? "text-sm text-green-600" : "text-sm text-destructive"}>
                    {state.message}
                </p>
            )}
        </form>
    );
}