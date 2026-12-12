import { AuthForm } from "@/components/auth-form";

export default function SignInPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <AuthForm />
      <p className="text-sm text-muted-foreground">
        Need an account? Ask your administrator.
      </p>
    </div>
  );
}