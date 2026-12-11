import { createInterface } from "node:readline/promises";
import { prisma } from "../lib/prisma";

const DAY = 24 * 60 * 60 * 1000;

// Small seeded random generator so the demo data is identical on every run.
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(20261210);
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
function pick<T>(items: T[]): T {
  return items[Math.floor(random() * items.length)];
}

// Same format the app uses when it creates SKUs.
const slug = (value: string) =>
  value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

type Status = "PAID" | "PACKED" | "SHIPPED" | "DELIVERED" | "CANCELLED";

type OrderLine = {
  variantId: number;
  requestedVariantId: number | null;
  quantity: number;
  unitPriceKobo: number;
};

type SeedMovement = {
  variantId: number;
  quantityChange: number;
  reason: "SALE" | "RETURN";
  note: string;
  orderId: number;
  createdAt: Date;
};

// popularity 0 means the product never sells (for the "not moving" report).
const CATALOG = [
  { brand: "Zuri", name: "Strap Sandal", type: "sandal", priceNaira: 18500, ageDays: 80, popularity: 5 },
  { brand: "Zuri", name: "Slide Slipper", type: "slipper", priceNaira: 9500, ageDays: 80, popularity: 6 },
  { brand: "Zuri", name: "Beaded Slipper", type: "slipper", priceNaira: 12000, ageDays: 20, popularity: 4 },
  { brand: "Ade & Co", name: "Block Heel", type: "heel", priceNaira: 28000, ageDays: 75, popularity: 3 },
  { brand: "Ade & Co", name: "Pointed Toes", type: "heel", priceNaira: 32000, ageDays: 75, popularity: 3 },
  { brand: "Ade & Co", name: "Stiletto", type: "heel", priceNaira: 34000, ageDays: 120, popularity: 0 },
  { brand: "Lagos Soles", name: "Platform Sandal", type: "sandal", priceNaira: 24000, ageDays: 60, popularity: 4 },
  { brand: "Lagos Soles", name: "Classic Loafer", type: "other", priceNaira: 26000, ageDays: 60, popularity: 2 },
  { brand: "Lagos Soles", name: "Fur Slipper", type: "slipper", priceNaira: 11000, ageDays: 120, popularity: 0 },
  { brand: "Kola Street", name: "Low Sneaker", type: "sneaker", priceNaira: 35000, ageDays: 70, popularity: 4 },
  { brand: "Kola Street", name: "Canvas Sneaker", type: "sneaker", priceNaira: 22000, ageDays: 70, popularity: 3 },
  { brand: "Kola Street", name: "High Top", type: "sneaker", priceNaira: 38000, ageDays: 15, popularity: 6 },
  { brand: "Mira", name: "Flat Sandal", type: "sandal", priceNaira: 14500, ageDays: 45, popularity: 5 },
  { brand: "Mira", name: "Wedge Heel", type: "heel", priceNaira: 26500, ageDays: 45, popularity: 2 },
];

const COLORS = ["black", "beige", "brown", "white"];
const SIZES = [38, 39, 40, 41, 42];
const FIRST = ["Amaka", "Tolu", "Ngozi", "Bisi", "Chidi", "Funmi", "Ife", "Kemi", "Sade", "Uche", "Zainab", "Halima", "Efe", "Bola", "Dami"];
const LAST = ["Obi", "Adeyemi", "Okafor", "Bello", "Eze", "Balogun", "Musa", "Nwosu", "Ogunleye", "Ibrahim", "Okoro", "Lawal"];
const AREAS = ["Yaba", "Lekki", "Surulere", "Ikeja", "Ajah", "Maryland", "Gbagada", "Ikorodu"];
const COURIERS = ["Swift Courier", "Metro Dispatch", "Express Link"];

function statusFor(daysAgo: number): Status {
  const r = random();
  if (r < 0.06) return "CANCELLED";
  if (daysAgo >= 7) return "DELIVERED";
  if (daysAgo >= 3) return r < 0.7 ? "DELIVERED" : "SHIPPED";
  if (daysAgo >= 1) return r < 0.5 ? "SHIPPED" : "PACKED";
  return r < 0.6 ? "PAID" : "PACKED";
}

async function confirmWipe(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const host = new URL(url).host;

  const [products, orders, movements] = await Promise.all([
    prisma.product.count(),
    prisma.order.count(),
    prisma.stockMovement.count(),
  ]);

  console.log(`\nDatabase: ${host}`);
  console.log(`This will DELETE ${products} products, ${orders} orders and ${movements} stock movements,`);
  console.log("then fill the database with fake demo data. User accounts are not touched.\n");

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Type the database host to continue: `);
  rl.close();

  if (answer.trim() !== host) {
    console.log("Cancelled. Nothing was changed.");
    return false;
  }
  return true;
}

async function main() {
  if (!(await confirmWipe())) return;

  const now = Date.now();
  console.log("\nClearing old data...");
  await prisma.$transaction([
    prisma.stockMovement.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.waitlistEntry.deleteMany(),
    prisma.order.deleteMany(),
    prisma.variant.deleteMany(),
    prisma.product.deleteMany(),
  ]);

  console.log("Creating products and opening stock...");
  const stock = new Map<number, number>();
  const variants: { id: number; productIndex: number; priceKobo: number }[] = [];

  for (const [index, item] of CATALOG.entries()) {
    const createdAt = new Date(now - item.ageDays * DAY);

    const pickedColors = COLORS.filter(() => random() < 0.7);
    const colors = pickedColors.length >= 2 ? pickedColors : COLORS.slice(0, 2);
    const pickedSizes = SIZES.filter(() => random() < 0.8);
    const sizes = pickedSizes.length >= 3 ? pickedSizes : [39, 40, 41];

    const variantData = colors.flatMap((color) =>
      sizes.map((size) => ({
        color,
        size,
        qty:
          item.popularity >= 5
            ? between(4, 9)
            : item.popularity === 0
              ? between(3, 8)
              : between(7, 14),
        sku: `${slug(item.brand)}-${slug(item.name)}-${slug(color)}-${size}`,
      }))
    );

    const product = await prisma.product.create({
      data: {
        brand: item.brand,
        name: item.name,
        type: item.type,
        priceKobo: item.priceNaira * 100,
        createdAt,
        variants: {
          create: variantData.map((v) => ({
            color: v.color,
            size: v.size,
            sku: v.sku,
            movements: {
              create: [
                {
                  quantityChange: v.qty,
                  reason: "PURCHASE" as const,
                  note: "Initial stock",
                  createdAt,
                },
              ],
            },
          })),
        },
      },
      include: { variants: true },
    });

    const qtyBySku = new Map(variantData.map((v) => [v.sku, v.qty]));
    for (const v of product.variants) {
      stock.set(v.id, qtyBySku.get(v.sku) ?? 0);
      variants.push({ id: v.id, productIndex: index, priceKobo: product.priceKobo });
    }
  }

  const sellable = variants.filter((v) => CATALOG[v.productIndex].popularity > 0);
  const weighted = sellable.flatMap((v) =>
    Array.from({ length: CATALOG[v.productIndex].popularity }, () => v)
  );

  // Plan the order dates first, then process them oldest to newest so stock never goes negative.
  const ORDER_COUNT = 48;
  const plans = Array.from({ length: ORDER_COUNT }, () => {
    const daysAgo = random() < 0.4 ? between(0, 6) : between(7, 28);
    const paidAt = new Date(now - daysAgo * DAY);
    paidAt.setUTCHours(between(7, 19), between(0, 59), 0, 0);
    if (paidAt.getTime() > now) paidAt.setTime(now - 5 * 60 * 1000);
    return { daysAgo, paidAt };
  }).sort((a, b) => a.paidAt.getTime() - b.paidAt.getTime());

  console.log("Creating orders...");
  let orderNumber = 0;

  for (const plan of plans) {
    const lines: OrderLine[] = [];
    const reserved = new Map<number, number>();
    const lineCount = random() < 0.7 ? 1 : random() < 0.8 ? 2 : 3;

    for (let l = 0; l < lineCount; l++) {
      let line: OrderLine | null = null;

      // Sometimes the item asked for is sold out, so a sibling of the same product is sent.
      const soldOut = sellable.filter((v) => (stock.get(v.id) ?? 0) === 0);
      if (soldOut.length > 0 && random() < 0.12) {
        const requested = pick(soldOut);
        const siblings = sellable.filter(
          (v) =>
            v.productIndex === requested.productIndex &&
            v.id !== requested.id &&
            (stock.get(v.id) ?? 0) - (reserved.get(v.id) ?? 0) >= 1
        );
        if (siblings.length > 0) {
          const sent = pick(siblings);
          line = {
            variantId: sent.id,
            requestedVariantId: requested.id,
            quantity: 1,
            unitPriceKobo: requested.priceKobo,
          };
        }
      }

      for (let attempt = 0; attempt < 5 && !line; attempt++) {
        const v = pick(weighted);
        const quantity = random() < 0.8 ? 1 : 2;
        const available = (stock.get(v.id) ?? 0) - (reserved.get(v.id) ?? 0);
        if (available >= quantity) {
          line = {
            variantId: v.id,
            requestedVariantId: null,
            quantity,
            unitPriceKobo: v.priceKobo,
          };
        }
      }

      if (line && !lines.some((x) => x.variantId === line!.variantId)) {
        lines.push(line);
        reserved.set(line.variantId, (reserved.get(line.variantId) ?? 0) + line.quantity);
      }
    }

    if (lines.length === 0) continue;

    orderNumber++;
    const status = statusFor(plan.daysAgo);
    const pickup = random() < 0.18;
    const hasSubstitution = lines.some((l) => l.requestedVariantId !== null);
    const adjustmentKobo = hasSubstitution && random() < 0.3 ? pick([-2000, 1000, 1500, 3000]) * 100 : 0;

    const order = await prisma.order.create({
      data: {
        customerName: `${pick(FIRST)} ${pick(LAST)}`,
        customerPhone: `+234 000 000 ${1000 + orderNumber}`,
        deliveryAddress: pickup ? "" : `${between(1, 60)} Sample Close, ${pick(AREAS)}`,
        deliveryChannel: pickup ? "Pickup" : pick(COURIERS),
        paymentRef: `DEMO-${1000 + orderNumber}`,
        priceAdjustmentKobo: adjustmentKobo,
        status,
        paidAt: plan.paidAt,
        createdAt: plan.paidAt,
        createdById: "seed",
        items: { create: lines },
      },
    });

    const movements: SeedMovement[] = lines.map((line) => ({
      variantId: line.variantId,
      quantityChange: -line.quantity,
      reason: "SALE",
      note: `Order #${order.id}`,
      orderId: order.id,
      createdAt: plan.paidAt,
    }));

    if (status === "CANCELLED") {
      const cancelledAt = new Date(Math.min(now, plan.paidAt.getTime() + 3 * 60 * 60 * 1000));
      for (const line of lines) {
        movements.push({
          variantId: line.variantId,
          quantityChange: line.quantity,
          reason: "RETURN",
          note: `Order #${order.id} cancelled`,
          orderId: order.id,
          createdAt: cancelledAt,
        });
      }
    }

    await prisma.stockMovement.createMany({ data: movements });

    if (status !== "CANCELLED") {
      for (const line of lines) {
        stock.set(line.variantId, (stock.get(line.variantId) ?? 0) - line.quantity);
      }
    }
  }

  console.log("Adding damages, restocks and waitlist entries...");

  const damageTargets = sellable.filter((v) => (stock.get(v.id) ?? 0) >= 3);
  for (let i = 0; i < 3 && damageTargets.length > 0; i++) {
    const v = pick(damageTargets);
    await prisma.stockMovement.create({
      data: {
        variantId: v.id,
        quantityChange: -1,
        reason: "DAMAGE",
        note: "Scuffed in storage",
        createdAt: new Date(now - between(2, 15) * DAY),
      },
    });
    stock.set(v.id, (stock.get(v.id) ?? 0) - 1);
  }

  const lowVariants = sellable.filter((v) => {
    const s = stock.get(v.id) ?? 0;
    return s >= 1 && s <= 2;
  });
  for (const v of lowVariants) {
    if (random() < 0.4) {
      await prisma.stockMovement.create({
        data: {
          variantId: v.id,
          quantityChange: 8,
          reason: "PURCHASE",
          note: "Restock",
          createdAt: new Date(now - 2 * DAY),
        },
      });
      stock.set(v.id, (stock.get(v.id) ?? 0) + 8);
    }
  }

  const empty = sellable.filter((v) => (stock.get(v.id) ?? 0) === 0);
  const waitStatuses = ["WAITING", "WAITING", "NOTIFIED", "CLOSED"] as const;
  for (const [i, status] of waitStatuses.entries()) {
    const v = empty[i];
    if (!v) break;
    const createdAt = new Date(now - between(1, 12) * DAY);
    await prisma.waitlistEntry.create({
      data: {
        customerName: `${pick(FIRST)} ${pick(LAST)}`,
        customerPhone: `+234 000 000 ${2000 + i}`,
        variantId: v.id,
        quantity: 1,
        refundKobo: random() < 0.7 ? v.priceKobo : null,
        status,
        createdAt,
        notifiedAt: status === "NOTIFIED" ? new Date(createdAt.getTime() + DAY) : null,
        createdById: "seed",
      },
    });
  }

  const low = [...stock.values()].filter((s) => s >= 1 && s <= 2).length;
  console.log(`\nDone. ${CATALOG.length} products, ${variants.length} variants, ${orderNumber} orders.`);
  console.log(`${low} variants are low on stock, ${empty.length} are sold out.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());