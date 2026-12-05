"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { mainNav } from "@/lib/navigation";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils/cn";
import { CommandPalette, OPEN_PALETTE_EVENT } from "@/components/layout/command-palette";

type AppShellClientProps = {
  userEmail?: string | null;
  children: React.ReactNode;
  modal: React.ReactNode;
};

export function AppShellClient({ userEmail, children, modal }: AppShellClientProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen min-w-0 overflow-x-hidden bg-background">
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
            <Sidebar userEmail={userEmail} />
          </aside>

          {open && (
            <button
              type="button"
              aria-label="Close menu"
              className="fixed inset-0 z-40 bg-black/60 lg:hidden"
              onClick={() => setOpen(false)}
            />
          )}

          <aside
            className={cn(
              "fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-200 lg:hidden",
              open ? "translate-x-0" : "-translate-x-full"
            )}
          >
            <Sidebar userEmail={userEmail} onNavigate={() => setOpen(false)} />
          </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:pl-64">
          <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-border mac-vibrancy px-4 py-3 lg:hidden">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-foreground motion-safe:transition-all motion-safe:duration-150 hover:border-border-muted hover:bg-card-hover active:scale-95"
              aria-label="Open menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/" className="flex-1 font-display text-base font-semibold tracking-tight text-primary">
              TaskFlow
            </Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
              aria-label="Quick actions"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted"
            >
              <Search className="h-4 w-4" />
            </button>
            <ThemeToggle compact />
          </div>
        <main className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">{children}</main>
      </div>

      <nav
        aria-label="Quick navigation"
        className="mac-vibrancy fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-30 flex overflow-hidden rounded-2xl border border-border shadow-2xl lg:hidden"
      >
        {mainNav
          // Today and Sessions are combined in My Day on small screens.
          .filter((item) => !["/monthly", "/today", "/sessions"].includes(item.href))
          .map(({ label, href, icon: Icon, match }) => {
            const isActive = match ? match(pathname) : pathname === href;

            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium active:bg-card-hover",
                  isActive ? "text-primary" : "text-muted"
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            );
          })}
      </nav>

      {modal}
      <CommandPalette />
    </div>
  );
}
