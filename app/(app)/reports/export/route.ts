import { prisma } from "@/lib/prisma";
import { getSession, isAdmin } from "@/lib/session";
import { formatLagos, getRange, parseRange } from "@/lib/dates";
import { toCsv } from "@/lib/csv";
import { getStockSnapshot } from "@/lib/reports";

function csvResponse(body: string, filename: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return new Response("Please sign in.", { status: 401 });
  }
  if (!(await isAdmin(session.user.id))) {
    return new Response("Only admins can export reports.", { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const today = formatLagos(new Date()).slice(0, 10);

  if (type === "orders") {
    const range = getRange(parseRange(searchParams.get("range")));
    const orders = await prisma.order.findMany({
      where: { paidAt: { gte: range.start, lt: range.end } },
      include: { items: { include: { variant: { include: { product: true } } } } },
      orderBy: { paidAt: "asc" },
    });

    const rows = orders.map((order) => {
      const itemsTotal = order.items.reduce((sum, i) => sum + i.unitPriceKobo * i.quantity, 0);
      const units = order.items.reduce((sum, i) => sum + i.quantity, 0);
      const summary = order.items
        .map(
          (i) =>
            `${i.quantity} x ${i.variant.product.brand} ${i.variant.product.name} ${i.variant.color} ${i.variant.size}`
        )
        .join("; ");

      return [
        order.id,
        formatLagos(order.paidAt),
        order.customerName,
        order.status,
        order.deliveryChannel,
        summary,
        units,
        itemsTotal / 100,
        order.priceAdjustmentKobo / 100,
        (itemsTotal + order.priceAdjustmentKobo) / 100,
      ];
    });

    const csv = toCsv(
      [
        "Order",
        "Paid (Lagos time)",
        "Customer",
        "Status",
        "Delivery channel",
        "Items",
        "Units",
        "Items total (NGN)",
        "Adjustment (NGN)",
        "Total (NGN)",
      ],
      rows
    );
    return csvResponse(csv, `orders-${range.key}-${today}.csv`);
  }

  if (type === "stock") {
    const stock = await getStockSnapshot();
    const rows = stock.map((v) => [
      v.brand,
      v.productName,
      v.type,
      v.color,
      v.size,
      v.sku,
      v.onHand,
      v.reorderLevel,
      v.onHand <= v.reorderLevel ? "Low" : "OK",
      v.priceKobo / 100,
    ]);

    const csv = toCsv(
      [
        "Brand",
        "Product",
        "Type",
        "Color",
        "Size",
        "SKU",
        "On hand",
        "Reorder level",
        "Status",
        "Price (NGN)",
      ],
      rows
    );
    return csvResponse(csv, `stock-${today}.csv`);
  }

  return new Response("Unknown export type.", { status: 400 });
}