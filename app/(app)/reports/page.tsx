import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { buildReport } from "@/lib/reports";
import { getRange, parseRange, RANGE_KEYS, RANGE_LABELS } from "@/lib/dates";
import { naira } from "@/lib/format";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type SearchParams = Promise<{ range?: string; idle?: string }>;

const IDLE_OPTIONS = [30, 60, 90];

type ItemLabel = { brand: string; productName: string; color: string; size: number };
const itemLabel = (v: ItemLabel) => `${v.brand} ${v.productName}, ${v.color}, size ${v.size}`;

function change(current: number, previous: number) {
  if (previous === 0) {
    return current === 0 ? "no sales in either period" : "no sales in the previous period";
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}% vs the previous period`;
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold">{value}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  );
}

function Empty({ cols, text }: { cols: number; text: string }) {
  return (
    <TableRow>
      <TableCell colSpan={cols}>{text}</TableCell>
    </TableRow>
  );
}

export default function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p>Loading reports...</p>}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportsContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  await requireAdmin();

  const params = await searchParams;
  const range = getRange(parseRange(params.range));
  const idleParam = Number(params.idle);
  const idleDays = IDLE_OPTIONS.includes(idleParam) ? idleParam : 30;

  const report = await buildReport(range, idleDays);
  const { sales, previousSales } = report;
  const average = sales.orders > 0 ? Math.round(sales.revenueKobo / sales.orders) : 0;

  const href = (r: string, idle: number) => `/reports?range=${r}&idle=${idle}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Reports</h1>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/reports/export?type=orders&range=${range.key}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Download orders (CSV)
          </a>
          <a
            href="/reports/export?type=stock"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Download stock (CSV)
          </a>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {RANGE_KEYS.map((key) => (
          <Link
            key={key}
            href={href(key, idleDays)}
            className={buttonVariants({
              variant: key === range.key ? "default" : "outline",
              size: "sm",
            })}
          >
            {RANGE_LABELS[key]}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={`Order sales, ${range.label.toLowerCase()}`}
          value={naira.format(sales.revenueKobo / 100)}
          note={change(sales.revenueKobo, previousSales.revenueKobo)}
        />
        <Stat label="Orders" value={String(sales.orders)} />
        <Stat label="Units sold through orders" value={String(sales.units)} />
        <Stat label="Average order" value={naira.format(average / 100)} />
      </div>
      <p className="text-sm text-muted-foreground">
        Money covers recorded orders only. Units sold on the Stock page with no order in this
        period: {report.walkInUnits} (not included above).
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Best sellers, {range.label.toLowerCase()}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Units sold</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.bestSellers.map((p) => (
                <TableRow key={p.name}>
                  <TableCell>{p.name}</TableCell>
                  <TableCell>{p.units}</TableCell>
                </TableRow>
              ))}
              {report.bestSellers.length === 0 && <Empty cols={2} text="No sales in this period." />}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Trending up (last 7 days vs the 7 before)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Last 7 days</TableHead>
                <TableHead>Previous 7 days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.trending.map((t) => (
                <TableRow key={t.name}>
                  <TableCell>{t.name}</TableCell>
                  <TableCell>{t.last7}</TableCell>
                  <TableCell>{t.prev7}</TableCell>
                </TableRow>
              ))}
              {report.trending.length === 0 && (
                <Empty cols={3} text="Nothing is selling faster than last week." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Restock candidates</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>On hand</TableHead>
                <TableHead>Why</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.restock.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{itemLabel(r)}</TableCell>
                  <TableCell>{r.onHand}</TableCell>
                  <TableCell>{r.reasons.join("; ")}</TableCell>
                </TableRow>
              ))}
              {report.restock.length === 0 && <Empty cols={3} text="Nothing needs restocking." />}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Low stock</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>On hand</TableHead>
                <TableHead>Reorder level</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.lowStock.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>{itemLabel(v)}</TableCell>
                  <TableCell>{v.sku}</TableCell>
                  <TableCell>{v.onHand}</TableCell>
                  <TableCell>{v.reorderLevel}</TableCell>
                </TableRow>
              ))}
              {report.lowStock.length === 0 && <Empty cols={4} text="Nothing is low on stock." />}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Not moving (no sale in {idleDays} days)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            {IDLE_OPTIONS.map((days) => (
              <Link
                key={days}
                href={href(range.key, days)}
                className={buttonVariants({
                  variant: days === idleDays ? "default" : "outline",
                  size: "sm",
                })}
              >
                {days} days
              </Link>
            ))}
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>On hand</TableHead>
                <TableHead>Last sold</TableHead>
                <TableHead>Value at selling price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.notMoving.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>{itemLabel(v)}</TableCell>
                  <TableCell>{v.onHand}</TableCell>
                  <TableCell>
                    {v.lastSaleAt ? v.lastSaleAt.toLocaleDateString("en-NG") : "Never"}
                  </TableCell>
                  <TableCell>{naira.format(v.valueKobo / 100)}</TableCell>
                </TableRow>
              ))}
              {report.notMoving.length === 0 && (
                <Empty cols={4} text="Everything in stock has sold recently." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}