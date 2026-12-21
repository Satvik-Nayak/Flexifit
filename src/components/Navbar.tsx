"use client";

import { SignInButton, SignUpButton, UserButton, useUser } from "@clerk/nextjs";
import {
  ActivityIcon,
  DumbbellIcon,
  HomeIcon,
  MenuIcon,
  SparklesIcon,
  UserIcon,
  XIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "./ui/button";

const HAS_CLERK_AND_CONVEX = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.NEXT_PUBLIC_CONVEX_URL
);

const NAV_LINKS = [
  { href: "/", label: "Home", icon: HomeIcon, authOnly: false },
  { href: "/workout", label: "Workout AI", icon: ActivityIcon, authOnly: false },
  { href: "/yoga", label: "Yoga AI", icon: SparklesIcon, authOnly: false },
  { href: "/generate-program", label: "Generate", icon: DumbbellIcon, authOnly: true },
  { href: "/profile", label: "Profile", icon: UserIcon, authOnly: true },
];

function NavbarContent({ isSignedIn }: { isSignedIn: boolean }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleLinks = NAV_LINKS.filter(
    (link) => !link.authOnly || (HAS_CLERK_AND_CONVEX && isSignedIn)
  );

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border py-3">
      <div className="container mx-auto px-4 flex items-center justify-between">
        {/* LOGO */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <div className="p-1.5 bg-primary/10 rounded border border-primary/30">
            <ZapIcon className="w-4 h-4 text-primary" />
          </div>
          <span className="text-xl font-bold font-mono tracking-tight">
            Flexi<span className="text-primary">t</span>.ai
          </span>
        </Link>

        {/* DESKTOP NAV */}
        <nav className="hidden md:flex items-center gap-6">
          {visibleLinks.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname?.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-primary"
                }`}
              >
                <Icon size={16} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* DESKTOP AUTH / CTA */}
        <div className="hidden md:flex items-center gap-3">
          {HAS_CLERK_AND_CONVEX ? (
            isSignedIn ? (
              <>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="border-primary/50 text-primary hover:text-white hover:bg-primary/10 font-mono"
                >
                  <Link href="/generate-program">AI Coach</Link>
                </Button>
                <UserButton />
              </>
            ) : (
              <>
                <SignInButton>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-primary/50 text-primary hover:text-white hover:bg-primary/10"
                  >
                    Sign In
                  </Button>
                </SignInButton>

                <SignUpButton>
                  <Button
                    size="sm"
                    className="bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    Sign Up
                  </Button>
                </SignUpButton>
              </>
            )
          ) : (
            <Button
              asChild
              size="sm"
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-mono"
            >
              <Link href="/workout">Start Training</Link>
            </Button>
          )}
        </div>

        {/* MOBILE TOGGLE */}
        <button
          type="button"
          className="md:hidden p-2 rounded border border-border text-foreground hover:border-primary/50"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
        </button>
      </div>

      {/* MOBILE DRAWER */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-background/95 backdrop-blur-md mt-3 px-4 py-4 space-y-3">
          {visibleLinks.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname?.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 py-2 text-sm font-medium ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon size={16} />
                <span>{label}</span>
              </Link>
            );
          })}
          {HAS_CLERK_AND_CONVEX && (
            <div className="pt-2 border-t border-border flex items-center gap-3">
              {isSignedIn ? (
                <UserButton />
              ) : (
                <>
                  <SignInButton>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 border-primary/50 text-primary"
                    >
                      Sign In
                    </Button>
                  </SignInButton>
                  <SignUpButton>
                    <Button
                      size="sm"
                      className="flex-1 bg-primary text-primary-foreground"
                    >
                      Sign Up
                    </Button>
                  </SignUpButton>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

function ClerkNavbar() {
  const { isSignedIn } = useUser();
  return <NavbarContent isSignedIn={Boolean(isSignedIn)} />;
}

const Navbar = () => {
  if (!HAS_CLERK_AND_CONVEX) {
    return <NavbarContent isSignedIn={false} />;
  }
  return <ClerkNavbar />;
};

export default Navbar;
