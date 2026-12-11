// import { prisma } from "../lib/prisma";

// async function main() {
//   const product = await prisma.product.create({
//     data: {
//       brand: "Demo",
//       name: "Leather Slide Sandal",
//       type: "sandal",
//       priceKobo: 1500000,
//       variants: {
//         create: [
//           { color: "black", size: 40, sku: "DEMO-SLD-BLK-40" },
//           { color: "black", size: 41, sku: "DEMO-SLD-BLK-41" },
//           { color: "brown", size: 40, sku: "DEMO-SLD-BRN-40" },
//         ],
//       },
//     },
//     include: { variants: true },
//   });

//   await prisma.stockMovement.create({
//     data: { variantId: product.variants[0].id, quantityChange: 5, reason: "PURCHASE" },
//   });
//   await prisma.stockMovement.create({
//     data: { variantId: product.variants[0].id, quantityChange: -1, reason: "SALE" },
//   });

//   const totals = await prisma.stockMovement.groupBy({
//     by: ["variantId"],
//     _sum: { quantityChange: true },
//   });
//   console.log(totals);
// }

// main()
//   .catch((e) => {
//     console.error(e);
//     process.exit(1);
//   })
//   .finally(() => prisma.$disconnect());