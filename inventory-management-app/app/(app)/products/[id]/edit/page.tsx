import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { EditProductForm } from "@/components/edit-product-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReorderLevelsForm } from "@/components/reorder-levels-form";
import { AddVariantsForm } from "@/components/add-variants-form";

export default function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <EditProductContent params={params} />
    </Suspense>
  );
}

async function EditProductContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId)) notFound();

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || product.archivedAt) notFound();

  const variants = await prisma.variant.findMany({
    where: { productId },
    orderBy: [{ color: "asc" }, { size: "asc" }],
  });
  const totals = await prisma.stockMovement.groupBy({
    by: ["variantId"],
    where: { variantId: { in: variants.map((v) => v.id) } },
    _sum: { quantityChange: true },
  });
  const onHandById = new Map(totals.map((t) => [t.variantId, t._sum.quantityChange ?? 0]));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Edit product</h1>
      <Card>
        <CardHeader>
          <CardTitle>
            {product.brand} {product.name}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EditProductForm
            product={{
              id: product.id,
              brand: product.brand,
              name: product.name,
              type: product.type,
              priceNaira: product.priceKobo / 100,
              imageUrl: product.imageUrl,
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reorder levels</CardTitle>
        </CardHeader>
        <CardContent>
          <ReorderLevelsForm
            productId={product.id}
            variants={variants.map((v) => ({
              id: v.id,
              color: v.color,
              size: v.size,
              sku: v.sku,
              onHand: onHandById.get(v.id) ?? 0,
              reorderLevel: v.reorderLevel,
            }))}
          />
        </CardContent>
      </Card>

            <Card>
        <CardHeader>
          <CardTitle>Add sizes or colors</CardTitle>
        </CardHeader>
        <CardContent>
          <AddVariantsForm
            productId={product.id}
            existing={variants.map((v) => `${v.color}:${v.size}`)}
          />
        </CardContent>
      </Card>
    </div>
  );
}