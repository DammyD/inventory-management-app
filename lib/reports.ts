import { prisma } from "./prisma";
import { daysAgo, type DateRange } from "./dates";

export type StockRow = {
  id: number;
  productId: number;
  brand: string;
  productName: string;
  type: string;
  color: string;
  size: number;
  sku: string;
  priceKobo: number;
  reorderLevel: number;
  productCreatedAt: Date;
  onHand: number;
};

export async function getStockSnapshot(): Promise<StockRow[]> {
  const [variants, totals] = await Promise.all([
    prisma.variant.findMany({
      where: { product: { archivedAt: null } },
      include: { product: true },
      orderBy: [{ productId: "asc" }, { color: "asc" }, { size: "asc" }],
    }),
    prisma.stockMovement.groupBy({
      by: ["variantId"],
      _sum: { quantityChange: true },
    }),
  ]);
  const onHandById = new Map(totals.map((t) => [t.variantId, t._sum.quantityChange ?? 0]));

  return variants.map((v) => ({
    id: v.id,
    productId: v.productId,
    brand: v.product.brand,
    productName: v.product.name,
    type: v.product.type,
    color: v.color,
    size: v.size,
    sku: v.sku,
    priceKobo: v.product.priceKobo,
    reorderLevel: v.reorderLevel,
    productCreatedAt: v.product.createdAt,
    onHand: onHandById.get(v.id) ?? 0,
  }));
}

// Units sold minus units returned, from the stock ledger (orders and Stock page sales).
async function netUnitsByVariant(start: Date, end: Date) {
  const rows = await prisma.stockMovement.groupBy({
    by: ["variantId"],
    where: { reason: { in: ["SALE", "RETURN"] }, createdAt: { gte: start, lt: end } },
    _sum: { quantityChange: true },
  });
  return new Map(rows.map((r) => [r.variantId, -(r._sum.quantityChange ?? 0)]));
}

// Money, from recorded orders only.
async function orderSales(start: Date, end: Date) {
  const orders = await prisma.order.findMany({
    where: {
      paidAt: { gte: start, lt: end },
      status: { notIn: ["CANCELLED", "REFUNDED"] },
    },
    include: { items: true },
  });

  let units = 0;
  let revenueKobo = 0;
  for (const order of orders) {
    for (const item of order.items) {
      units += item.quantity;
      revenueKobo += item.unitPriceKobo * item.quantity;
    }
    revenueKobo += order.priceAdjustmentKobo;
  }
  return { orders: orders.length, units, revenueKobo };
}

// Units sold through the Stock page, with no order behind them.
async function stockPageSales(start: Date, end: Date) {
  const result = await prisma.stockMovement.aggregate({
    where: { reason: "SALE", orderId: null, createdAt: { gte: start, lt: end } },
    _sum: { quantityChange: true },
  });
  return -(result._sum.quantityChange ?? 0);
}

export async function buildReport(range: DateRange, idleDays: number) {
  const now = range.end;
  const last7 = daysAgo(7, now);
  const prev7 = daysAgo(14, now);
  const last30 = daysAgo(30, now);
  const idleCutoff = daysAgo(idleDays, now);

  const [
    stock,
    unitsInRange,
    units7,
    unitsPrev7,
    sales,
    previousSales,
    walkInUnits,
    lastSaleRows,
    waitingRows,
    askedRows,
  ] = await Promise.all([
    getStockSnapshot(),
    netUnitsByVariant(range.start, range.end),
    netUnitsByVariant(last7, now),
    netUnitsByVariant(prev7, last7),
    orderSales(range.start, range.end),
    orderSales(range.previousStart, range.start),
    stockPageSales(range.start, range.end),
    prisma.stockMovement.groupBy({
      by: ["variantId"],
      where: { reason: "SALE" },
      _max: { createdAt: true },
    }),
    prisma.waitlistEntry.groupBy({
      by: ["variantId"],
      where: { status: "WAITING" },
      _count: { _all: true },
    }),
    prisma.orderItem.groupBy({
      by: ["requestedVariantId"],
      where: {
        requestedVariantId: { not: null },
        order: { paidAt: { gte: last30 }, status: { notIn: ["CANCELLED", "REFUNDED"] } },
      },
      _sum: { quantity: true },
    }),
  ]);

  const lastSaleById = new Map(lastSaleRows.map((r) => [r.variantId, r._max.createdAt]));
  const waitingById = new Map(waitingRows.map((r) => [r.variantId, r._count._all]));
  const askedById = new Map<number, number>();
  for (const row of askedRows) {
    if (row.requestedVariantId !== null) {
      askedById.set(row.requestedVariantId, row._sum.quantity ?? 0);
    }
  }

  // Best sellers: units per product in the chosen period.
  const productUnits = new Map<number, { name: string; units: number }>();
  for (const v of stock) {
    const units = unitsInRange.get(v.id) ?? 0;
    if (units <= 0) continue;
    const entry = productUnits.get(v.productId) ?? {
      name: `${v.brand} ${v.productName}`,
      units: 0,
    };
    entry.units += units;
    productUnits.set(v.productId, entry);
  }
  const bestSellers = [...productUnits.values()].sort((a, b) => b.units - a.units).slice(0, 5);

  // Low stock.
  const lowStock = stock
    .filter((v) => v.onHand <= v.reorderLevel)
    .sort((a, b) => a.onHand - b.onHand);

  // Not moving: in stock, product older than the window, and no sale inside the window.
  const notMoving = stock
    .filter((v) => {
      const lastSale = lastSaleById.get(v.id) ?? null;
      return (
        v.onHand > 0 &&
        v.productCreatedAt < idleCutoff &&
        (lastSale === null || lastSale < idleCutoff)
      );
    })
    .map((v) => ({
      ...v,
      lastSaleAt: lastSaleById.get(v.id) ?? null,
      valueKobo: v.onHand * v.priceKobo,
    }))
    .sort((a, b) => b.valueKobo - a.valueKobo);

  // Trending: products selling more in the last 7 days than in the 7 days before.
  const trendByProduct = new Map<number, { name: string; last7: number; prev7: number }>();
  for (const v of stock) {
    const last = units7.get(v.id) ?? 0;
    const prev = unitsPrev7.get(v.id) ?? 0;
    if (last === 0 && prev === 0) continue;
    const entry = trendByProduct.get(v.productId) ?? {
      name: `${v.brand} ${v.productName}`,
      last7: 0,
      prev7: 0,
    };
    entry.last7 += last;
    entry.prev7 += prev;
    trendByProduct.set(v.productId, entry);
  }
  const trending = [...trendByProduct.values()]
    .filter((t) => t.last7 > t.prev7)
    .sort((a, b) => b.last7 - b.prev7 - (a.last7 - a.prev7))
    .slice(0, 5);

  // Restock candidates: plain rules, with the reasons shown.
  const restock = stock
    .map((v) => {
      const sold14 = (units7.get(v.id) ?? 0) + (unitsPrev7.get(v.id) ?? 0);
      const waiting = waitingById.get(v.id) ?? 0;
      const asked = askedById.get(v.id) ?? 0;
      const runningLow = sold14 > 0 && v.onHand < sold14;

      const reasons: string[] = [];
      if (waiting > 0) {
        reasons.push(`${waiting} ${waiting === 1 ? "customer" : "customers"} waiting`);
      }
      if (asked > 0) {
        reasons.push(`wanted but out of stock: ${asked} in the last 30 days`);
      }
      if (runningLow) {
        reasons.push(`sold ${sold14} in 14 days, ${v.onHand} left`);
      }

      return {
        ...v,
        reasons,
        score: waiting * 3 + asked * 2 + (runningLow ? sold14 : 0),
      };
    })
    .filter((r) => r.reasons.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return {
    sales,
    previousSales,
    walkInUnits,
    bestSellers,
    lowStock,
    notMoving,
    trending,
    restock,
    idleDays,
  };
}