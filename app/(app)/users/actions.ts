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

export async function setUserActive(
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

  const userId = String(formData.get("userId") ?? "");
  const intent = String(formData.get("intent") ?? "");

  if (!userId || (intent !== "deactivate" && intent !== "reactivate")) {
    return { ok: false, message: "Invalid request." };
  }
  if (intent === "deactivate" && userId === session.user.id) {
    return { ok: false, message: "You can't deactivate your own account." };
  }

  try {
    if (intent === "deactivate") {
      await auth.api.banUser({
        body: { userId, banReason: "Deactivated by an administrator" },
        headers: await headers(),
      });
    } else {
      await auth.api.unbanUser({
        body: { userId },
        headers: await headers(),
      });
    }
  } catch (error) {
    if (error instanceof APIError) {
      return { ok: false, message: error.message || "Could not update the account." };
    }
    throw error;
  }

  revalidatePath("/users");
  return {
    ok: true,
    message: intent === "deactivate" ? "Account deactivated." : "Account reactivated.",
  };
}

export async function resetUserPassword(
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

  const userId = String(formData.get("userId") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");

  if (!userId) {
    return { ok: false, message: "Invalid request." };
  }
  if (userId === session.user.id) {
    return { ok: false, message: "Use the Account page to change your own password." };
  }
  if (newPassword.length < 8) {
    return { ok: false, message: "Password must be at least 8 characters." };
  }

  try {
    await auth.api.setUserPassword({
      body: { userId, newPassword },
      headers: await headers(),
    });
    await auth.api.revokeUserSessions({
      body: { userId },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { ok: false, message: error.message || "Could not reset the password." };
    }
    throw error;
  }

  revalidatePath("/users");
  return { ok: true, message: "Password reset. They have been signed out everywhere." };
}