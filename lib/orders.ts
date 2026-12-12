import { prisma } from "./prisma";

export class OrderError extends Error {}

export type OrderItemInput = {
  variantId: number;
  quantity: number;
  requestedVariantId?: number | null;
};

export type OrderInput = {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryChannel: string;
  paymentRef: string | null;
  items: OrderItemInput[];
  createdById: string;
  priceAdjustmentKobo?: number;
};

export async function placeOrder(input: OrderInput) {
  const merged = new Map<
    string,
    { variantId: number; requestedVariantId: number | null; quantity: number }
  >();
  for (const item of input.items) {
    const requestedVariantId =
      item.requestedVariantId && item.requestedVariantId !== item.variantId
        ? item.requestedVariantId
        : null;
    const key = `${item.variantId}:${requestedVariantId ?? ""}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      merged.set(key, {
        variantId: item.variantId,
        requestedVariantId,
        quantity: item.quantity,
      });
    }
  }
  const lines = [...merged.values()];

  const wanted = new Map<number, number>();
  for (const line of lines) {
    wanted.set(line.variantId, (wanted.get(line.variantId) ?? 0) + line.quantity);
  }
  const ids = [...wanted.keys()].sort((a, b) => a - b);
  const lookupIds = [
    ...new Set([
      ...ids,
      ...lines.flatMap((l) => (l.requestedVariantId ? [l.requestedVariantId] : [])),
    ]),
  ];

  return prisma.$transaction(
    async (tx) => {
      // --- row locks start ---
      // Lock the variants being sent, in a fixed order, so two orders can never wait on each other.
      for (const id of ids) {
        const locked = await tx.$queryRaw<{ id: number }[]>`
          SELECT id FROM "Variant" WHERE id = ${id} FOR UPDATE
        `;
        if (locked.length === 0) {
          throw new OrderError("One of the items no longer exists.");
        }
      }
      // --- row locks end ---

      const variants = await tx.variant.findMany({
        where: { id: { in: lookupIds } },
        include: { product: true },
      });
      const byId = new Map(variants.map((v) => [v.id, v]));

      const totals = await tx.stockMovement.groupBy({
        by: ["variantId"],
        where: { variantId: { in: ids } },
        _sum: { quantityChange: true },
      });
      const onHandById = new Map(
        totals.map((t) => [t.variantId, t._sum.quantityChange ?? 0])
      );

      for (const id of ids) {
        const variant = byId.get(id);
        if (!variant) {
          throw new OrderError("One of the items no longer exists.");
        }
        const label = `${variant.product.brand} ${variant.product.name}, ${variant.color}, size ${variant.size}`;
        if (variant.product.archivedAt) {
          throw new OrderError(`${label} is no longer available.`);
        }
        const quantity = wanted.get(id) ?? 0;
        const onHand = onHandById.get(id) ?? 0;
        if (onHand < quantity) {
          throw new OrderError(
            `Not enough stock for ${label}: ${onHand} on hand, ${quantity} requested.`
          );
        }
      }

      const orderLines = lines.map((line) => {
        const variant = byId.get(line.variantId);
        if (!variant) {
          throw new OrderError("One of the items no longer exists.");
        }
        const requested = line.requestedVariantId ? byId.get(line.requestedVariantId) : null;
        if (line.requestedVariantId && !requested) {
          throw new OrderError("The originally requested item no longer exists.");
        }
        // What the customer paid for decides the price: the requested item if substituted.
        const priceSource = requested ?? variant;
        return {
          variantId: line.variantId,
          requestedVariantId: line.requestedVariantId,
          quantity: line.quantity,
          unitPriceKobo: priceSource.product.priceKobo,
        };
      });

      const itemsTotal = orderLines.reduce(
        (sum, line) => sum + line.unitPriceKobo * line.quantity,
        0
      );
      const priceAdjustmentKobo = input.priceAdjustmentKobo ?? 0;
      if (itemsTotal + priceAdjustmentKobo < 0) {
        throw new OrderError("The price adjustment is larger than the order total.");
      }

      const created = await tx.order.create({
        data: {
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          deliveryAddress: input.deliveryAddress,
          deliveryChannel: input.deliveryChannel,
          paymentRef: input.paymentRef,
          priceAdjustmentKobo: priceAdjustmentKobo,
          createdById: input.createdById,
          items: { create: orderLines },
        },
      });

      await tx.stockMovement.createMany({
        data: orderLines.map((line) => ({
          variantId: line.variantId,
          quantityChange: -line.quantity,
          reason: "SALE" as const,
          note: `Order #${created.id}`,
          orderId: created.id,
        })),
      });

      return created;
    },
    { timeout: 15000 }
  );
}