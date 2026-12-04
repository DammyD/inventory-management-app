import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { buttonVariants, Button } from "@/components/ui/button";
import { ArchiveProductButton } from "@/components/archive-product-button";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/session";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" });

type SearchParams = Promise<{ q?: string; type?: string }>;

export default function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<p>Loading products...</p>}>
            <ProductsContent searchParams={searchParams} />
        </Suspense>
    );
}

async function ProductsContent({ searchParams }: { searchParams: SearchParams }) {
    await connection();
    await requireUser();

    const { q = "", type = "" } = await searchParams;
    const search = q.trim();

    const types = await prisma.product.findMany({
        where: { archivedAt: null },
        distinct: ["type"],
        select: { type: true },
        orderBy: { type: "asc" },
    });

    const products = await prisma.product.findMany({
        where: {
            archivedAt: null,
            ...(type ? { type } : {}),
            ...(search
                ? {
                    OR: [
                        { name: { contains: search, mode: "insensitive" as const } },
                        { brand: { contains: search, mode: "insensitive" as const } },
                        {
                            variants: {
                                some: { sku: { contains: search, mode: "insensitive" as const } },
                            },
                        },
                    ],
                }
                : {}),
        },
        include: { _count: { select: { variants: true } } },
        orderBy: { createdAt: "desc" },
    });

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold">Products</h1>
                <Link href="/products/new" className={buttonVariants()}>
                    Add product
                </Link>
            </div>

            <form method="get" className="flex flex-wrap items-center gap-2">
                <Input
                    name="q"
                    defaultValue={search}
                    placeholder="Search name, brand or SKU"
                    className="w-64"
                />
                <select
                    name="type"
                    defaultValue={type}
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                    <option value="">All types</option>
                    {types.map((t) => (
                        <option key={t.type} value={t.type}>
                            {t.type}
                        </option>
                    ))}
                </select>
                <Button type="submit">Search</Button>
                {(search || type) && (
                    <Link href="/products" className={buttonVariants({ variant: "outline" })}>
                        Clear
                    </Link>
                )}
            </form>

            <Card>
                <CardHeader>
                    <CardTitle>All products</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Brand</TableHead>
                                <TableHead>Name</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Price</TableHead>
                                <TableHead>Variants</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {products.map((p) => (
                                <TableRow key={p.id}>
                                    <TableCell>{p.brand}</TableCell>
                                    <TableCell>{p.name}</TableCell>
                                    <TableCell>{p.type}</TableCell>
                                    <TableCell>{naira.format(p.priceKobo / 100)}</TableCell>
                                    <TableCell>{p._count.variants}</TableCell>
                                    <TableCell>
                                        <div className="flex items-start gap-2">
                                            <Link
                                                href={`/products/${p.id}/edit`}
                                                className={buttonVariants({ variant: "outline", size: "sm" })}
                                            >
                                                Edit
                                            </Link>
                                            <ArchiveProductButton productId={p.id} />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {products.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={6}>No products found.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}