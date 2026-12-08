"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import { getSession } from "@/lib/session";

const reasonSign = { PURCHASE: 1, RETURN: 1, SALE: -1, DAMAGE: -1 } as const;
type AllowedReason = keyof typeof reasonSign;

export type ActionState = { ok: boolean; message: string } | null;

class StockError extends Error {}

export async function recordMovement(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
    const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }

  const variantId = Number(formData.get("variantId"));
  const quantity = Number(formData.get("quantity"));
  const reason = String(formData.get("reason"));

  if (!Number.isInteger(variantId) || variantId <= 0) {
    return { ok: false, message: "Choose a valid variant." };
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, message: "Quantity must be a whole number above zero." };
  }
  if (!Object.keys(reasonSign).includes(reason)) {
    return { ok: false, message: "Choose a valid reason." };
  }

  const change = reasonSign[reason as AllowedReason] * quantity;

  try {
    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: number }[]>`
        SELECT id FROM "Variant" WHERE id = ${variantId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new StockError("That variant no longer exists.");
      }

      const current = await tx.stockMovement.aggregate({
        where: { variantId },
        _sum: { quantityChange: true },
      });
      const onHand = current._sum.quantityChange ?? 0;

      if (onHand + change < 0) {
        throw new StockError(`Not enough stock. Only ${onHand} on hand.`);
      }

      await tx.stockMovement.create({
        data: { variantId, quantityChange: change, reason: reason as AllowedReason },
      });
    });
  } catch (error) {
    if (error instanceof StockError) {
      return { ok: false, message: error.message };
    }
    throw error;
  }

  let waiting = 0;
  if (change > 0) {
    waiting = await prisma.waitlistEntry.count({
      where: { variantId, status: "WAITING" },
    });
  }

  revalidatePath("/stock");
  revalidatePath("/waitlist");
  return {
    ok: true,
    message:
      waiting > 0
        ? `Movement recorded. ${waiting} ${waiting === 1 ? "customer is" : "customers are"} waiting for this item, see the Waitlist.`
        : "Movement recorded.",
  };
}