import { AuthForm } from "@/components/auth-form";

export default function SignUpPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Create account</h1>
      <AuthForm mode="sign-up" />
    </div>
  );
}