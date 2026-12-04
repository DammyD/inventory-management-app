"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { getSession, isAdmin } from "@/lib/session";

export type UserFormState = { ok: boolean; message: string } | null;

const roleMap = { staff: "user", admin: "admin" } as const;

export async function createStaffUser(
  _prev: UserFormState,
  formData: FormData
): Promise<UserFormState> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Please sign in." };
  }
  if (!(await isAdmin(session.user.id))) {
    return { ok: false, message: "Only admins can do this." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const roleKey = String(formData.get("role") ?? "staff");

  if (!name || !email) {
    return { ok: false, message: "Name and email are required." };
  }
  if (password.length < 8) {
    return { ok: false, message: "Password must be at least 8 characters." };
  }
  if (!(roleKey in roleMap)) {
    return { ok: false, message: "Choose a valid role." };
  }

  try {
    await auth.api.createUser({
      body: {
        email,
        password,
        name,
        role: roleMap[roleKey as keyof typeof roleMap],
      },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { ok: false, message: error.message || "Could not create the user." };
    }
    throw error;
  }

  revalidatePath("/users");
  return { ok: true, message: `Created an account for ${email}.` };
}