import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isAdmin, requireUser } from "@/lib/session";
import { isPickupChannel, naira, statusLabel } from "@/lib/format";
import { OrderActions } from "@/components/order-actions";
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

export default function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p>Loading orders...</p>}>
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function OrdersContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const session = await requireUser();
  const admin = await isAdmin(session.user.id);

  const { view = "open" } = await searchParams;
  const showAll = view === "all";

  const orders = await prisma.order.findMany({
    where: showAll ? {} : { status: { in: ["PAID", "PACKED", "SHIPPED"] } },
    include: {
      items: {
        include: {
          variant: { include: { product: true } },
          requestedVariant: { include: { product: true } },
        },
      },
    },
    orderBy: { paidAt: showAll ? "desc" : "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Orders</h1>
        <Link href="/orders/new" className={buttonVariants()}>
          Record order
        </Link>
      </div>

      <div className="flex gap-2">
        <Link
          href="/orders"
          className={buttonVariants({ variant: showAll ? "outline" : "default", size: "sm" })}
        >
          Open
        </Link>
        <Link
          href="/orders?view=all"
          className={buttonVariants({ variant: showAll ? "default" : "outline", size: "sm" })}
        >
          All
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {showAll ? "All orders (newest first)" : "Delivery queue (oldest first)"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Delivery</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => {
                const itemsTotal = order.items.reduce(
                  (sum, item) => sum + item.unitPriceKobo * item.quantity,
                  0
                );
                const total = itemsTotal + order.priceAdjustmentKobo;
                return (
                  <TableRow key={order.id}>
                    <TableCell>{order.id}</TableCell>
                    <TableCell>{order.paidAt.toLocaleString("en-NG")}</TableCell>
                    <TableCell>
                      {order.customerName}
                      <div className="text-xs text-muted-foreground">{order.customerPhone}</div>
                    </TableCell>
                    <TableCell>
                      {order.items.map((item) => (
                        <div key={item.id}>
                          {item.quantity} x {item.variant.product.name}, {item.variant.color},{" "}
                          {item.variant.size}
                          {item.requestedVariant && (
                            <div className="text-xs text-muted-foreground">
                              substituted for {item.requestedVariant.product.name},{" "}
                              {item.requestedVariant.color}, {item.requestedVariant.size}
                            </div>
                          )}
                        </div>
                      ))}
                    </TableCell>
                    <TableCell>
                      {naira.format(total / 100)}
                      {order.priceAdjustmentKobo !== 0 && (
                        <div className="text-xs text-muted-foreground">
                          includes {order.priceAdjustmentKobo > 0 ? "+" : ""}
                          {naira.format(order.priceAdjustmentKobo / 100)} adjustment
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {order.deliveryChannel}
                      <div className="text-xs text-muted-foreground">{order.deliveryAddress}</div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          order.status === "CANCELLED"
                            ? "destructive"
                            : order.status === "DELIVERED"
                              ? "default"
                              : "secondary"
                        }
                      >
                       {statusLabel(order.status, isPickupChannel(order.deliveryChannel))}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <OrderActions
                        orderId={order.id}
                        status={order.status}
                        canCancel={admin}
                        isPickup={isPickupChannel(order.deliveryChannel)}
                      />  
                    </TableCell>
                  </TableRow>
                );
              })}
              {orders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8}>No orders found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}