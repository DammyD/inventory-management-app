import { prisma } from "./prisma";

export class OrderError extends Error {}

export type OrderInput = {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryChannel: string;
  paymentRef: string | null;
  items: { variantId: number; quantity: number }[];
  createdById: string;
};

export async function placeOrder(input: OrderInput) {
  const wanted = new Map<number, number>();
  for (const item of input.items) {
    wanted.set(item.variantId, (wanted.get(item.variantId) ?? 0) + item.quantity);
  }
  const ids = [...wanted.keys()].sort((a, b) => a - b);

  return prisma.$transaction(
    async (tx) => {
      // --- row locks start ---
      // Lock in a fixed order so two orders can never wait on each other.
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
        where: { id: { in: ids } },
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

      const lines: { variantId: number; quantity: number; unitPriceKobo: number }[] = [];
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
        lines.push({ variantId: id, quantity, unitPriceKobo: variant.product.priceKobo });
      }

      const created = await tx.order.create({
        data: {
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          deliveryAddress: input.deliveryAddress,
          deliveryChannel: input.deliveryChannel,
          paymentRef: input.paymentRef,
          createdById: input.createdById,
          items: { create: lines },
        },
      });

      await tx.stockMovement.createMany({
        data: lines.map((line) => ({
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