import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
// import { recordMovement } from "../actions";
import { RecordMovementForm } from "@/components/record-movement-form";
import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { requireUser } from "@/lib/session";

export default function StockPage() {
    return (
        <Suspense fallback={<p>Loading stock...</p>}>
            <StockContent />
        </Suspense>
    );
}

async function StockContent() {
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
    const stockByVariant = new Map(
        totals.map((t) => [t.variantId, t._sum.quantityChange ?? 0])
    );

    const recent = await prisma.stockMovement.findMany({
        include: { variant: { include: { product: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
    });

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-semibold">Stock</h1>

            <Card>
                <CardHeader>
                    <CardTitle>Record a movement</CardTitle>
                </CardHeader>
                <CardContent>
                    <RecordMovementForm
                        options={variants.map((v) => ({
                            id: v.id,
                            label: `${v.product.brand} ${v.product.name}, ${v.color}, size ${v.size}`,
                        }))}
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Current stock</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Product</TableHead>
                                <TableHead>Color</TableHead>
                                <TableHead>Size</TableHead>
                                <TableHead>SKU</TableHead>
                                <TableHead>On hand</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {variants.map((v) => {
                                const onHand = stockByVariant.get(v.id) ?? 0;
                                const low = onHand <= v.reorderLevel;
                                return (
                                    <TableRow key={v.id}>
                                        <TableCell>{v.product.brand} {v.product.name}</TableCell>
                                        <TableCell>{v.color}</TableCell>
                                        <TableCell>{v.size}</TableCell>
                                        <TableCell>{v.sku}</TableCell>
                                        <TableCell>{onHand}</TableCell>
                                        <TableCell>
                                            <Badge variant={low ? "destructive" : "secondary"}>
                                                {low ? "Low" : "OK"}
                                            </Badge>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Recent movements</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>When</TableHead>
                                <TableHead>Variant</TableHead>
                                <TableHead>Reason</TableHead>
                                <TableHead>Change</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {recent.map((m) => (
                                <TableRow key={m.id}>
                                    <TableCell>{m.createdAt.toLocaleString("en-NG")}</TableCell>
                                    <TableCell>
                                        {m.variant.product.name}, {m.variant.color}, {m.variant.size}
                                    </TableCell>
                                    <TableCell>{m.reason}</TableCell>
                                    <TableCell>{m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}