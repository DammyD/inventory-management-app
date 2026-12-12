"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const COLORS = ["black", "beige", "brown", "white"];
export const SIZES = [38, 39, 40, 41, 42];

export function VariantGrid({ existing = [] }: { existing?: string[] }) {
  const taken = new Set(existing);

  const [colors, setColors] = useState(() => [
    ...new Set([...COLORS, ...existing.map((key) => key.split(":")[0])]),
  ]);
  const [sizes, setSizes] = useState(() =>
    [...new Set([...SIZES, ...existing.map((key) => Number(key.split(":")[1]))])].sort(
      (a, b) => a - b
    )
  );
  const [newColor, setNewColor] = useState("");
  const [newSize, setNewSize] = useState("");

  function addColor() {
    const color = newColor.trim().toLowerCase();
    if (!color || color.includes(":")) return;
    setColors((current) => (current.includes(color) ? current : [...current, color]));
    setNewColor("");
  }

  function addSize() {
    const size = Number(newSize);
    if (!Number.isInteger(size) || size < 20 || size > 60) return;
    setSizes((current) =>
      current.includes(size) ? current : [...current, size].sort((a, b) => a - b)
    );
    setNewSize("");
  }

  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="font-medium">Stock per color and size</p>
        <p className="text-muted-foreground">
          Leave a cell empty if you don&apos;t stock it. Enter 0 to create it with no stock yet.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-2">
          <thead>
            <tr>
              <th></th>
              {sizes.map((size) => (
                <th key={size} className="font-medium">
                  {size}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {colors.map((color) => (
              <tr key={color}>
                <td className="pr-2 font-medium">{color}</td>
                {sizes.map((size) => {
                  const exists = taken.has(`${color}:${size}`);
                  return (
                    <td key={size}>
                      <Input
                        name={`qty:${color}:${size}`}
                        type="number"
                        min={0}
                        step={1}
                        disabled={exists}
                        placeholder={exists ? "has" : undefined}
                        title={exists ? "Already exists" : undefined}
                        className="w-16"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Input
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addColor();
              }
            }}
            placeholder="New color"
            className="w-32"
          />
          <Button type="button" variant="outline" size="sm" onClick={addColor}>
            Add color
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Input
            value={newSize}
            onChange={(e) => setNewSize(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addSize();
              }
            }}
            type="number"
            placeholder="New size"
            className="w-28"
          />
          <Button type="button" variant="outline" size="sm" onClick={addSize}>
            Add size
          </Button>
        </div>
      </div>
    </div>
  );
}