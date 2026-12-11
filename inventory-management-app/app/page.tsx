import { Suspense } from "react";
import type { Metadata } from "next";
// import Image from "next/image";
import { getLandingPhotos, UNSPLASH_UTM } from "@/lib/unsplash";
import { PhotoCarousel } from "@/components/photo-carousel";
import Link from "next/link";
import {
  Boxes,
  Clock,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getSession } from "@/lib/session";
import { APP_NAME, APP_TAGLINE, CONTACT } from "@/lib/brand";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: `${APP_NAME} | ${APP_TAGLINE}`,
  description:
    "Stock per size and color, paid orders from WhatsApp, and the reports a shop owner actually asks for.",
};

const NAV = [
  { href: "#home", label: "Home" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

type Feature = { icon: LucideIcon; title: string; text: string };

const FEATURES: Feature[] = [
  {
    icon: Boxes,
    title: "Stock by size and color",
    text: "Every pair is counted. Stock comes from a ledger of movements, so the numbers always add up and can always be explained.",
  },
  {
    icon: ShieldCheck,
    title: "No double selling",
    text: "An order is checked and recorded in a single database transaction, so the last pair can't be sold twice.",
  },
  {
    icon: ShoppingCart,
    title: "Orders from WhatsApp",
    text: "Record paid orders, move them from packed to delivered, and handle courier and pickup in one queue, oldest first.",
  },
  {
    icon: Clock,
    title: "Sold out before payment",
    text: "Record substitutions, price differences and refunds, and keep a waitlist so customers can be told when an item is back.",
  },
  {
    icon: TrendingUp,
    title: "Answers, not charts",
    text: "How much sold this week, what is low, what is not moving, what to restock. Download orders and stock as CSV.",
  },
  {
    icon: Users,
    title: "Admins and staff",
    text: "Staff can sell and record stock. Only admins change products, see reports and manage accounts.",
  },
];

const contactLinks = [
  CONTACT.email && { label: "Email", href: `mailto:${CONTACT.email}` },
  CONTACT.github && { label: "GitHub", href: CONTACT.github },
  CONTACT.linkedin && { label: "LinkedIn", href: CONTACT.linkedin },
].filter((link): link is { label: string; href: string } => Boolean(link));

function SignInLink({ size = "default" }: { size?: "default" | "lg" }) {
  return (
    <Link href="/sign-in" className={buttonVariants({ size })}>
      Sign in
    </Link>
  );
}

async function Cta({ size = "default" }: { size?: "default" | "lg" }) {
  const session = await getSession();
  if (!session) return <SignInLink size={size} />;
  return (
    <Link href="/stock" className={buttonVariants({ size })}>
      Open the app
    </Link>
  );
}

async function HeroPhotos() {
  const photos = await getLandingPhotos();
  if (photos.length === 0) {
    return <div className="aspect-[4/5] rounded-2xl bg-muted" />;
  }
  return <PhotoCarousel photos={photos} utm={UNSPLASH_UTM} />;
}

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3">
          <a href="#home" className="flex items-center gap-2 font-semibold">
            <Boxes className="size-5" />
            {APP_NAME}
          </a>
          <nav className="order-last flex w-full gap-6 text-sm text-muted-foreground sm:order-none sm:w-auto">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-foreground">
                {item.label}
              </a>
            ))}
          </nav>
          <Suspense fallback={<SignInLink />}>
            <Cta />
          </Suspense>
        </div>
      </header>

      <main>
        <section id="home" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto grid max-w-5xl items-center gap-10 px-6 md:grid-cols-2">
            <div className="space-y-6">
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Know exactly what is on the shelf.
              </h1>
              <p className="max-w-md text-lg text-muted-foreground">
                A small inventory and order manager for a shoe business. It tracks stock for every
                size and color, records paid orders that arrive on WhatsApp, and answers the
                questions a shop owner asks every week.
              </p>
              <Suspense fallback={<SignInLink size="lg" />}>
                <Cta size="lg" />
              </Suspense>
            </div>
          
            <Suspense fallback={<div className="aspect-[4/5] rounded-2xl bg-muted" />}>
              <HeroPhotos />
            </Suspense>
          </div>
        </section>

        <section id="about" className="scroll-mt-20 border-t py-16 sm:py-24">
          <div className="mx-auto max-w-5xl space-y-10 px-6">
            <div className="max-w-xl space-y-3">
              <h2 className="text-2xl font-semibold tracking-tight">About</h2>
              <p className="text-muted-foreground">
                Built for a small shoe seller who takes orders on WhatsApp. It keeps stock honest,
                orders moving, and the numbers easy to read.
              </p>
            </div>
            <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="space-y-2">
                    <Icon className="size-5 text-muted-foreground" />
                    <h3 className="font-medium">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="contact" className="scroll-mt-20 border-t py-16 sm:py-24">
          <div className="mx-auto max-w-5xl space-y-4 px-6">
            <h2 className="text-2xl font-semibold tracking-tight">Contact</h2>
            <p className="max-w-xl text-muted-foreground">
              Questions about the app, or how it was built? Get in touch.
            </p>
            {contactLinks.length > 0 ? (
              <div className="flex flex-wrap gap-6 text-sm">
                {contactLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    className="underline underline-offset-4"
                    {...(link.href.startsWith("mailto:")
                      ? {}
                      : { target: "_blank", rel: "noopener noreferrer" })}
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Contact details will be added here.</p>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t py-10">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-6 px-6">
          <div className="space-y-1">
            <a href="#home" className="flex items-center gap-2 font-semibold">
              <Boxes className="size-5" />
              {APP_NAME}
            </a>
            <p className="text-sm text-muted-foreground">
              Built with Next.js, TypeScript, Prisma and PostgreSQL. &copy; {new Date().getFullYear()} by DammyD.
            </p>
          </div>
          <nav className="flex gap-6 text-sm text-muted-foreground">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-foreground">
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}