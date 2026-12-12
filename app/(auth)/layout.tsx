import Link from "next/link";
import { APP_NAME } from "@/lib/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <Link href="/" className="block font-semibold">
          {APP_NAME}
        </Link>
        {children}
      </div>
    </div>
  );
}