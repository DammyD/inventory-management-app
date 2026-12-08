import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { OrderForm } from "@/components/order-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NewOrderPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <NewOrderContent />
    </Suspense>
  );
}

async function NewOrderContent() {
  await connection();
  await requireUser();

  const variants = await prisma.variant.findMany({
    where: { product: { archivedAt: null } },
    include: { product: true },
    orderBy: [{ productId: "asc" }, { color: "asc" }, { size: "asc" }],
  });

  const totals = await prisma.stockMovement.groupBy({
    by: ["variantId"],
    _sum: { quantityChange: true },
  });
  const onHandById = new Map(
    totals.map((t) => [t.variantId, t._sum.quantityChange ?? 0])
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Record order</h1>
      <Card>
        <CardHeader>
          <CardTitle>Paid order</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderForm
              options={variants.map((v) => ({
              id: v.id,
              label: `${v.product.brand} ${v.product.name}, ${v.color}, size ${v.size} (${onHandById.get(v.id) ?? 0} in stock)`,
              priceKobo: v.product.priceKobo,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}