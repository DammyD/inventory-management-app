"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export type WaitlistFormState = { ok: boolean; message: string } | null;

export async function addWaitlistEntry(
  _prev: WaitlistFormState,
  formData: FormData
): Promise<WaitlistFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }

  const customerName = String(formData.get("customerName") ?? "").trim();
  const customerPhone = String(formData.get("customerPhone") ?? "").trim();
  const variantId = Number(formData.get("variantId"));
  const quantity = Number(formData.get("quantity"));
  const refundRaw = String(formData.get("refund") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();

  if (!customerName || !customerPhone) {
    return { ok: false, message: "Customer name and phone are required." };
  }
  if (!Number.isInteger(variantId) || variantId <= 0) {
    return { ok: false, message: "Choose an item." };
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, message: "Quantity must be a whole number above zero." };
  }

  let refundKobo: number | null = null;
  if (refundRaw !== "") {
    const refundNaira = Number(refundRaw);
    if (!Number.isFinite(refundNaira) || refundNaira < 0 || refundNaira > 100000000) {
      return { ok: false, message: "Enter the refund as a number, or leave it empty." };
    }
    refundKobo = Math.round(refundNaira * 100);
  }

  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    include: { product: true },
  });
  if (!variant || variant.product.archivedAt) {
    return { ok: false, message: "That item no longer exists." };
  }

  await prisma.waitlistEntry.create({
    data: {
      customerName,
      customerPhone,
      variantId,
      quantity,
      refundKobo,
      note: note || null,
      createdById: session.user.id,
    },
  });

  revalidatePath("/waitlist");
  return { ok: true, message: `Added ${customerName} to the waitlist.` };
}

export async function updateWaitlistStatus(
  _prev: WaitlistFormState,
  formData: FormData
): Promise<WaitlistFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }

  const id = Number(formData.get("id"));
  const intent = String(formData.get("intent"));

  if (!Number.isInteger(id) || id <= 0 || (intent !== "notify" && intent !== "close")) {
    return { ok: false, message: "Invalid request." };
  }

  const result =
    intent === "notify"
      ? await prisma.waitlistEntry.updateMany({
          where: { id, status: "WAITING" },
          data: { status: "NOTIFIED", notifiedAt: new Date() },
        })
      : await prisma.waitlistEntry.updateMany({
          where: { id, status: { in: ["WAITING", "NOTIFIED"] } },
          data: { status: "CLOSED" },
        });

  if (result.count === 0) {
    return {
      ok: false,
      message: "This entry has already changed. Refresh the page and try again.",
    };
  }

  revalidatePath("/waitlist");
  return { ok: true, message: "Updated." };
}