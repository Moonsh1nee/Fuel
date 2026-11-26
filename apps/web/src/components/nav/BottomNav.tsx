"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_LINKS } from "@/components/nav/navLinks";

/**
 * Bottom tab bar for phones. A hamburger sheet hid every destination behind a
 * tap; five daily destinations belong on screen.
 */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-card/95 backdrop-blur md:hidden"
      aria-label="Основная навигация"
    >
      {/* Settings lives in the user menu; six tabs don't fit a phone width. */}
      {NAV_LINKS.filter((link) => link.href !== "/settings").map((link) => {
        const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
        const Icon = link.icon;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? "page" : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
              isActive ? "text-fuel-text" : "text-muted-foreground"
            }`}
          >
            <Icon className="h-5 w-5" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
