"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/password-input";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email"));
    const password = String(formData.get("password"));

    const res =
      mode === "sign-up"
        ? await signUp.email({ name: String(formData.get("name")), email, password })
        : await signIn.email({ email, password });

    setPending(false);

    if (res.error) {
      setError(res.error.message || "Something went wrong.");
      return;
    }
    router.push("/stock");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-sm space-y-4">
      {mode === "sign-up" && <Input name="name" placeholder="Full name" required />}
      <Input name="email" type="email" placeholder="Email" required />
      <PasswordInput name="password" placeholder="Password" minLength={8} required />      <Button type="submit" disabled={pending}>
        {pending ? "Please wait..." : mode === "sign-up" ? "Create account" : "Sign in"}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </form>
  );
}