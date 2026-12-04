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

  const cells: { color: string; size: number; qty: number }[] = [];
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
    return { ok: false, message: "Enter a quantity in at least one cell." };
  }
  if (cells.some((c) => !c.color || !Number.isInteger(c.size) || c.size < 20 || c.size > 60)) {
    return { ok: false, message: "Invalid color or size." };
  }
  if (cells.some((c) => !Number.isInteger(c.qty) || c.qty < 0)) {
    return { ok: false, message: "Quantities must be whole numbers, zero or more." };
  }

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
        message: "A variant with the same SKU already exists. Check the brand and name.",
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