"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, isAdmin } from "@/lib/session";
import { OrderError, placeOrder } from "@/lib/orders";
import { isPickupChannel } from "@/lib/format";

export type OrderFormState = { ok: boolean; message: string } | null;

// class OrderError extends Error {}

export async function createOrder(
  _prev: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }

  const customerName = String(formData.get("customerName") ?? "").trim();
  const customerPhone = String(formData.get("customerPhone") ?? "").trim();
  const deliveryAddress = String(formData.get("deliveryAddress") ?? "").trim();
  const deliveryChannel = String(formData.get("deliveryChannel") ?? "").trim();
  const paymentRef = String(formData.get("paymentRef") ?? "").trim();
  const adjustmentRaw = String(formData.get("priceAdjustment") ?? "").trim();
  const adjustmentNaira = adjustmentRaw === "" ? 0 : Number(adjustmentRaw);
  if (!Number.isFinite(adjustmentNaira) || Math.abs(adjustmentNaira) > 10000000) {
    return { ok: false, message: "Enter the price adjustment as a number, or leave it empty." };
  }
  const priceAdjustmentKobo = Math.round(adjustmentNaira * 100);

   if (
    !customerName ||
    !customerPhone ||
    !deliveryChannel ||
    (!deliveryAddress && !isPickupChannel(deliveryChannel))
  ) {
    return {
      ok: false,
      message:
        "Customer name, phone and delivery channel are required, plus an address unless it's a pickup.",
    };
  }

  const variantIds = formData.getAll("variantId").map(Number);
  const quantities = formData.getAll("quantity").map(Number);

  if (variantIds.length === 0 || variantIds.length !== quantities.length) {
    return { ok: false, message: "Add at least one item." };
  }

   const requestedRaw = formData.getAll("requestedVariantId").map(String);

  const items: { variantId: number; quantity: number; requestedVariantId: number | null }[] = [];
  for (let i = 0; i < variantIds.length; i++) {
    const variantId = variantIds[i];
    const quantity = quantities[i];
    const requestedVariantId = requestedRaw[i] ? Number(requestedRaw[i]) : null;
    if (
      !Number.isInteger(variantId) ||
      variantId <= 0 ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      (requestedVariantId !== null &&
        (!Number.isInteger(requestedVariantId) || requestedVariantId <= 0))
    ) {
      return {
        ok: false,
        message: "Each item needs a variant and a whole number quantity above zero.",
      };
    }
    items.push({ variantId, quantity, requestedVariantId });
  }

  let orderId: number;
  try {
    const order = await placeOrder({
      customerName,
      customerPhone,
      deliveryAddress,
      deliveryChannel,
      paymentRef: paymentRef || null,
      priceAdjustmentKobo: priceAdjustmentKobo,
      items,
      createdById: session.user.id,
    });
    orderId = order.id;
  } catch (error) {
    if (error instanceof OrderError) {
      return { ok: false, message: error.message };
    }
    throw error;
  }

  revalidatePath("/orders");
  revalidatePath("/stock");
  return { ok: true, message: `Order #${orderId} recorded.` };
}

const nextStatus = {
  PAID: "PACKED",
  PACKED: "SHIPPED",
  SHIPPED: "DELIVERED",
} as const;

export async function advanceOrder(
  _prev: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }

  const id = Number(formData.get("id"));
  const from = String(formData.get("from"));

  if (!Number.isInteger(id) || id <= 0 || !(from in nextStatus)) {
    return { ok: false, message: "Invalid order." };
  }

  const fromStatus = from as keyof typeof nextStatus;
  const toStatus = nextStatus[fromStatus];

  const result = await prisma.order.updateMany({
    where: { id, status: fromStatus },
    data: { status: toStatus },
  });

  if (result.count === 0) {
    return {
      ok: false,
      message: "This order's status has changed. Refresh the page and try again.",
    };
  }

  revalidatePath("/orders");
  return { ok: true, message: `Order #${id} marked ${toStatus.toLowerCase()}.` };
}

export async function cancelOrder(
  _prev: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }
  if (!(await isAdmin(session.user.id))) {
    return { ok: false, message: "Only admins can cancel orders." };
  }

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Invalid order." };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const updated = await tx.order.updateMany({
          where: { id, status: { in: ["PAID", "PACKED"] } },
          data: { status: "CANCELLED" },
        });
        if (updated.count === 0) {
          throw new OrderError("Only paid or packed orders can be cancelled.");
        }

        const items = await tx.orderItem.findMany({ where: { orderId: id } });
        await tx.stockMovement.createMany({
          data: items.map((item) => ({
            variantId: item.variantId,
            quantityChange: item.quantity,
            reason: "RETURN" as const,
            note: `Order #${id} cancelled`,
            orderId: id,
          })),
        });
      },
      { timeout: 15000 }
    );
  } catch (error) {
    if (error instanceof OrderError) {
      return { ok: false, message: error.message };
    }
    throw error;
  }

  revalidatePath("/orders");
  revalidatePath("/stock");
  return { ok: true, message: `Order #${id} cancelled and items returned to stock.` };
}