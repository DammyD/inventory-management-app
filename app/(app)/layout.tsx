import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { isAdmin, requireUser } from "@/lib/session";

async function AuthGate({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const admin = await isAdmin(session.user.id);

  return (
    <div className="flex min-h-screen">
      <AppSidebar isAdmin={admin} />
      <main className="min-w-0 flex-1 p-3 sm:p-6 md:p-8">{children}</main>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}