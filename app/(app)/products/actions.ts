"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, isAdmin } from "@/lib/session";

export type ProductFormState = { ok: boolean; message: string } | null;

const slug = (value: string) =>
  value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

type VariantCell = { color: string; size: number; qty: number };

function parseVariantCells(formData: FormData): { cells: VariantCell[] } | { error: string } {
  const cells: VariantCell[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty:")) continue;
    const raw = String(value).trim();
    if (raw === "") continue;
    const [, color, sizeText] = key.split(":");
    cells.push({
      color: (color ?? "").trim().toLowerCase(),
      size: Number(sizeText),
      qty: Number(raw),
    });
  }

  if (cells.length === 0) {
    return { error: "Enter a quantity in at least one cell." };
  }
  if (cells.some((c) => !c.color || !Number.isInteger(c.size) || c.size < 20 || c.size > 60)) {
    return { error: "Invalid color or size." };
  }
  if (cells.some((c) => !Number.isInteger(c.qty) || c.qty < 0)) {
    return { error: "Quantities must be whole numbers, zero or more." };
  }
  return { cells };
}

async function checkSkus(skus: string[]): Promise<string | null> {
  const seen = new Set<string>();
  for (const sku of skus) {
    if (seen.has(sku)) {
      return `Two of your entries produce the same SKU (${sku}). Check for similar color names.`;
    }
    seen.add(sku);
  }

  const taken = await prisma.variant.findMany({
    where: { sku: { in: skus } },
    select: {
      sku: true,
      product: { select: { brand: true, name: true, archivedAt: true } },
    },
    take: 5,
  });
  if (taken.length === 0) return null;

  const list = taken
    .map(
      (t) =>
        `${t.sku} (${t.product.brand} ${t.product.name}${t.product.archivedAt ? ", archived" : ""})`
    )
    .join(", ");
  return `These SKUs are already used: ${list}.`;
}

export async function createProduct(
  _prev: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }
  if (!(await isAdmin(session.user.id))) {
    return { ok: false, message: "Only admins can do this." };
  }

  const brand = String(formData.get("brand") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const priceNaira = Number(formData.get("price"));
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();

  if (!brand || !name || !type) {
    return { ok: false, message: "Brand, name and type are required." };
  }
  if (!Number.isFinite(priceNaira) || priceNaira <= 0) {
    return { ok: false, message: "Enter a price above zero." };
  }

  const parsed = parseVariantCells(formData);
  if ("error" in parsed) {
    return { ok: false, message: parsed.error };
  }
  const { cells } = parsed;

  const priceKobo = Math.round(priceNaira * 100);

  const variants = cells.map((cell) => ({
    color: cell.color,
    size: cell.size,
    sku: `${slug(brand)}-${slug(name)}-${slug(cell.color)}-${cell.size}`,
    movements: {
      create:
        cell.qty > 0
          ? [{ quantityChange: cell.qty, reason: "PURCHASE" as const, note: "Initial stock" }]
          : [],
    },
  }));

  const skuProblem = await checkSkus(variants.map((v) => v.sku));
  if (skuProblem) {
    return { ok: false, message: skuProblem };
  }

  try {
    await prisma.product.create({
      data: {
        brand,
        name,
        type,
        priceKobo,
        imageUrl: imageUrl || null,
        variants: { create: variants },
      },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return {
        ok: false,
        message: "That product was just created by someone else. Reload the page and check.",
      };
    }
    throw error;
  }

  revalidatePath("/products");
  revalidatePath("/stock");
  const totalUnits = cells.reduce((sum, c) => sum + c.qty, 0);
  return {
    ok: true,
    message: `Created ${brand} ${name}: ${variants.length} variants, ${totalUnits} units in stock.`,
  };
}

export async function updateProduct(
  _prev: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
     const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }
  if (!(await isAdmin(session.user.id))) {
    return { ok: false, message: "Only admins can do this." };
  }

  const id = Number(formData.get("id"));
  const brand = String(formData.get("brand") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const priceNaira = Number(formData.get("price"));
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();

  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Invalid product." };
  }
  if (!brand || !name || !type) {
    return { ok: false, message: "Brand, name and type are required." };
  }
  if (!Number.isFinite(priceNaira) || priceNaira <= 0) {
    return { ok: false, message: "Enter a price above zero." };
  }

  try {
    await prisma.product.update({
      where: { id },
      data: {
        brand,
        name,
        type,
        priceKobo: Math.round(priceNaira * 100),
        imageUrl: imageUrl || null,
      },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") {
      return { ok: false, message: "That product no longer exists." };
    }
    throw error;
  }

  revalidatePath("/products");
  revalidatePath("/stock");
  return { ok: true, message: "Product updated." };
}

export async function archiveProduct(
  _prev: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
     const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }
  if (!(await isAdmin(session.user.id))) {
    return { ok: false, message: "Only admins can do this." };
  }

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Invalid product." };
  }

  const stock = await prisma.stockMovement.aggregate({
    where: { variant: { productId: id } },
    _sum: { quantityChange: true },
  });
  const onHand = stock._sum.quantityChange ?? 0;

  if (onHand > 0) {
    return {
      ok: false,
      message: `Can't archive: ${onHand} units still in stock. Sell or write them off first.`,
    };
  }

  await prisma.product.update({
    where: { id },
    data: { archivedAt: new Date() },
  });

  revalidatePath("/products");
  revalidatePath("/stock");
  return { ok: true, message: "Product archived." };
}

export async function updateReorderLevels(
  _prev: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }
  if (!(await isAdmin(session.user.id))) {
    return { ok: false, message: "Only admins can do this." };
  }

  const productId = Number(formData.get("productId"));
  if (!Number.isInteger(productId) || productId <= 0) {
    return { ok: false, message: "Invalid product." };
  }

  const updates: { id: number; level: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("reorder:")) continue;
    const raw = String(value).trim();
    const id = Number(key.slice("reorder:".length));
    const level = Number(raw);
    if (
      raw === "" ||
      !Number.isInteger(id) ||
      id <= 0 ||
      !Number.isInteger(level) ||
      level < 0 ||
      level > 100000
    ) {
      return { ok: false, message: "Reorder levels must be whole numbers, zero or more." };
    }
    updates.push({ id, level });
  }

  if (updates.length === 0) {
    return { ok: false, message: "Nothing to update." };
  }

  // Make sure every variant really belongs to this product.
  const owned = await prisma.variant.findMany({
    where: { productId, id: { in: updates.map((u) => u.id) } },
    select: { id: true },
  });
  if (owned.length !== updates.length) {
    return { ok: false, message: "Some of those variants don't belong to this product." };
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.variant.update({ where: { id: u.id }, data: { reorderLevel: u.level } })
    )
  );

  revalidatePath("/stock");
  revalidatePath("/reports");
  revalidatePath(`/products/${productId}/edit`);
  return { ok: true, message: "Reorder levels saved." };
}

export async function addVariants(
  _prev: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }
  if (!(await isAdmin(session.user.id))) {
    return { ok: false, message: "Only admins can do this." };
  }

  const productId = Number(formData.get("productId"));
  if (!Number.isInteger(productId) || productId <= 0) {
    return { ok: false, message: "Invalid product." };
  }

  const parsed = parseVariantCells(formData);
  if ("error" in parsed) {
    return { ok: false, message: parsed.error };
  }
  const { cells } = parsed;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || product.archivedAt) {
    return { ok: false, message: "That product no longer exists." };
  }

  const prepared = cells.map((cell) => ({
    ...cell,
    sku: `${slug(product.brand)}-${slug(product.name)}-${slug(cell.color)}-${cell.size}`,
  }));

  const skuProblem = await checkSkus(prepared.map((p) => p.sku));
  if (skuProblem) {
    return { ok: false, message: skuProblem };
  }

  try {
    await prisma.$transaction(
      prepared.map((cell) =>
        prisma.variant.create({
          data: {
            productId,
            color: cell.color,
            size: cell.size,
            sku: cell.sku,
            movements: {
              create:
                cell.qty > 0
                  ? [{ quantityChange: cell.qty, reason: "PURCHASE" as const, note: "Initial stock" }]
                  : [],
            },
          },
        })
      )
    );
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return {
        ok: false,
        message: "One of those color and size combinations was just added. Reload the page and check.",
      };
    }
    throw error;
  }

  revalidatePath("/products");
  revalidatePath("/stock");
  revalidatePath(`/products/${productId}/edit`);
  const totalUnits = cells.reduce((sum, c) => sum + c.qty, 0);
  return {
    ok: true,
    message: `Added ${cells.length} ${cells.length === 1 ? "variant" : "variants"}, ${totalUnits} units in stock.`,
  };
}