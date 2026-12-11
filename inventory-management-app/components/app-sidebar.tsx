"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Boxes,
  Clock,
  LogOut,
  Package,
  ShoppingCart,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";
import { signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

type NavLink = { href: string; label: string; icon: LucideIcon };

const baseLinks: NavLink[] = [
  { href: "/stock", label: "Stock", icon: Boxes },
  { href: "/products", label: "Products", icon: Package },
  { href: "/orders", label: "Orders", icon: ShoppingCart },
  { href: "/waitlist", label: "Waitlist", icon: Clock },
];

const adminLinks: NavLink[] = [
  { href: "/reports", label: "Reports", icon: TrendingUp },
  { href: "/users", label: "Users", icon: Users },
];

const accountLink: NavLink = { href: "/account", label: "Account", icon: User };

export function AppSidebar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const links = [...baseLinks, ...(isAdmin ? adminLinks : []), accountLink];

  return (
    <aside className="sticky top-0 h-screen w-14 shrink-0 self-start overflow-y-auto border-r bg-muted/40 p-2 md:w-56 md:p-4">
      <Link
        href="/"
        title={APP_NAME}
        aria-label={APP_NAME}
        className="mb-6 flex h-9 items-center justify-center gap-2 text-lg font-semibold md:justify-start"
      >
        <Boxes className="size-5 md:hidden" />
        <span className="hidden md:inline">{APP_NAME}</span>
      </Link>

      <nav className="flex flex-col gap-1">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              title={link.label}
              aria-label={link.label}
              className={cn(
                "flex h-9 items-center justify-center gap-2 rounded-md text-sm hover:bg-accent md:justify-start md:px-3",
                pathname.startsWith(link.href) && "bg-accent font-medium"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="hidden md:inline">{link.label}</span>
            </Link>
          );
        })}
      </nav>

      <Button
        variant="outline"
        size="sm"
        title="Sign out"
        aria-label="Sign out"
        className="mt-6 w-full px-0 md:px-3"
        onClick={async () => {
          await signOut();
          router.push("/");
          router.refresh();
        }}
      >
        <LogOut className="size-4" />
        <span className="hidden md:inline">Sign out</span>
      </Button>
    </aside>
  );
}