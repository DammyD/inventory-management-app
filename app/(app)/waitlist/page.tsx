import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { naira } from "@/lib/format";
import { WaitlistForm } from "@/components/waitlist-form";
import { WaitlistActions } from "@/components/waitlist-actions";
import { buttonVariants } from "@/components/ui/button";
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

type SearchParams = Promise<{ view?: string }>;

export default function WaitlistPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p>Loading waitlist...</p>}>
      <WaitlistContent searchParams={searchParams} />
    </Suspense>
  );
}

async function WaitlistContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  await requireUser();

  const { view = "open" } = await searchParams;
  const showAll = view === "all";

  const entries = await prisma.waitlistEntry.findMany({
    where: showAll ? {} : { status: { in: ["WAITING", "NOTIFIED"] } },
    include: { variant: { include: { product: true } } },
    orderBy: { createdAt: showAll ? "desc" : "asc" },
  });

  const variants = await prisma.variant.findMany({
    where: { product: { archivedAt: null } },
    include: { product: true },
    orderBy: [{ productId: "asc" }, { color: "asc" }, { size: "asc" }],
  });

  const totals = await prisma.stockMovement.groupBy({
    by: ["variantId"],
    _sum: { quantityChange: true },
  });
  const onHandById = new Map(totals.map((t) => [t.variantId, t._sum.quantityChange ?? 0]));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Waitlist</h1>

      <Card>
        <CardHeader>
          <CardTitle>Add a customer</CardTitle>
        </CardHeader>
        <CardContent>
          <WaitlistForm
            options={variants.map((v) => ({
              id: v.id,
              label: `${v.product.brand} ${v.product.name}, ${v.color}, size ${v.size} (${onHandById.get(v.id) ?? 0} in stock)`,
            }))}
          />
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Link
          href="/waitlist"
          className={buttonVariants({ variant: showAll ? "outline" : "default", size: "sm" })}
        >
          Open
        </Link>
        <Link
          href="/waitlist?view=all"
          className={buttonVariants({ variant: showAll ? "default" : "outline", size: "sm" })}
        >
          All
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{showAll ? "All entries (newest first)" : "Waiting (oldest first)"}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Added</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Item</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>In stock now</TableHead>
                <TableHead>Refunded</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => {
                const onHand = onHandById.get(entry.variantId) ?? 0;
                const open = entry.status !== "CLOSED";
                const backInStock = open && onHand >= entry.quantity;
                return (
                  <TableRow key={entry.id}>
                    <TableCell>{entry.createdAt.toLocaleDateString("en-NG")}</TableCell>
                    <TableCell>
                      {entry.customerName}
                      <div className="text-xs text-muted-foreground">{entry.customerPhone}</div>
                      {entry.note && (
                        <div className="text-xs text-muted-foreground">{entry.note}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {entry.variant.product.brand} {entry.variant.product.name},{" "}
                      {entry.variant.color}, size {entry.variant.size}
                    </TableCell>
                    <TableCell>{entry.quantity}</TableCell>
                    <TableCell>
                      {onHand}
                      {backInStock && (
                        <div className="mt-1">
                          <Badge>Back in stock</Badge>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {entry.refundKobo !== null ? naira.format(entry.refundKobo / 100) : "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={entry.status === "CLOSED" ? "outline" : "secondary"}>
                        {entry.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <WaitlistActions id={entry.id} status={entry.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
              {entries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8}>No entries found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}