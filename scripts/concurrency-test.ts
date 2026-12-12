import { prisma } from "../lib/prisma";
import { OrderError, placeOrder } from "../lib/orders";

const INITIAL_STOCK = 4;
const ATTEMPTS = 10;
const QUANTITY_PER_ORDER = 1;

async function main() {
  const stamp = Date.now();
  const product = await prisma.product.create({
    data: {
      brand: "TEST",
      name: `Concurrency ${stamp}`,
      type: "other",
      priceKobo: 100000,
      variants: {
        create: [
          {
            color: "test",
            size: 99,
            sku: `TEST-CONC-${stamp}`,
            movements: {
              create: [
                {
                  quantityChange: INITIAL_STOCK,
                  reason: "PURCHASE",
                  note: "Concurrency test stock",
                },
              ],
            },
          },
        ],
      },
    },
    include: { variants: true },
  });
  const variantId = product.variants[0].id;
  const orderIds: number[] = [];

  try {
    console.log(
      `Created a test variant with ${INITIAL_STOCK} units. Firing ${ATTEMPTS} orders at once...`
    );
    const started = Date.now();

    const results = await Promise.allSettled(
      Array.from({ length: ATTEMPTS }, (_, i) =>
        placeOrder({
          customerName: `Tester ${i}`,
          customerPhone: "0000000000",
          deliveryAddress: "Test address",
          deliveryChannel: "Test",
          paymentRef: null,
          items: [{ variantId, quantity: QUANTITY_PER_ORDER }],
          createdById: "concurrency-test",
        })
      )
    );

    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    let succeeded = 0;
    let outOfStock = 0;
    let otherErrors = 0;

    for (const result of results) {
      if (result.status === "fulfilled") {
        succeeded++;
        orderIds.push(result.value.id);
      } else if (result.reason instanceof OrderError) {
        outOfStock++;
      } else {
        otherErrors++;
        console.error("Unexpected error:", result.reason?.message ?? result.reason);
      }
    }

    const sum = await prisma.stockMovement.aggregate({
      where: { variantId },
      _sum: { quantityChange: true },
    });
    const finalOnHand = sum._sum.quantityChange ?? 0;
    const sold = succeeded * QUANTITY_PER_ORDER;

    const noOversell = sold <= INITIAL_STOCK;
    const neverNegative = finalOnHand >= 0;
    const booksBalance = INITIAL_STOCK - sold === finalOnHand;

    console.log(`\nFinished in ${seconds}s`);
    console.log(`  Orders accepted:            ${succeeded}`);
    console.log(`  Rejected, not enough stock: ${outOfStock}`);
    console.log(`  Failed for other reasons:   ${otherErrors}`);
    console.log(`  Final stock on hand:        ${finalOnHand}`);
    console.log(`\n  Never sold more than we had: ${noOversell ? "PASS" : "FAIL"}`);
    console.log(`  Stock never below zero:      ${neverNegative ? "PASS" : "FAIL"}`);
    console.log(`  Books balance:               ${booksBalance ? "PASS" : "FAIL"}`);

    if (otherErrors > 0) {
      console.log(
        "\nSome orders failed for reasons other than stock. With a database far away, the " +
          "likely cause is transaction timeouts. The checks above still hold, but try " +
          "a smaller ATTEMPTS value for a cleaner run."
      );
    }
    if (!noOversell || !neverNegative || !booksBalance) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.stockMovement.deleteMany({ where: { variantId } });
    await prisma.orderItem.deleteMany({ where: { variantId } });
    if (orderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    }
    await prisma.variant.delete({ where: { id: variantId } });
    await prisma.product.delete({ where: { id: product.id } });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());