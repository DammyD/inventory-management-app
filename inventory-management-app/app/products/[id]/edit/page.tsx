import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { EditProductForm } from "@/components/edit-product-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Suspense } from "react";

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
  const { id } = await params;
 const productId = Number(id);
  if (!Number.isInteger(productId)) notFound();

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || product.archivedAt) notFound();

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
    </div>
  );
}