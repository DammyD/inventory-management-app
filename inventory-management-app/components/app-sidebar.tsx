"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

const baseLinks = [
  { href: "/stock", label: "Stock" },
  { href: "/products", label: "Products" },
  { href: "/orders", label: "Orders" },
  { href: "/waitlist", label: "Waitlist" },
  { href: "/account", label: "Account" },
];

export function AppSidebar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const links = isAdmin
    ? [...baseLinks, { href: "/reports", label: "Reports" }, { href: "/users", label: "Users" }]
    : baseLinks;

  return (
    <aside className="w-56 shrink-0 border-r bg-muted/40 p-4">
      <p className="mb-6 text-lg font-semibold">Inventory</p>
      <nav className="flex flex-col gap-1">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-md px-3 py-2 text-sm hover:bg-accent",
              pathname.startsWith(link.href) && "bg-accent font-medium"
            )}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <Button
        variant="outline"
        size="sm"
        className="mt-6 w-full"
        onClick={async () => {
          await signOut();
          router.push("/sign-in");
          router.refresh();
        }}
      >
        Sign out
      </Button>
    </aside>
  );
}