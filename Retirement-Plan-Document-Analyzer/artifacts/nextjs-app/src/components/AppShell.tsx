// Persistent app chrome rendered around every page: top nav with logo,
// fake current-user avatar, and a centered main content container.
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CURRENT_USER } from "@/lib/mockData";
import { Logo } from "./Logo";
import { ChatPanel } from "./ChatPanel";
import { MaterialIcon } from "./ui/MaterialIcon";

interface NavItem {
  label: string;
  href: string;
  icon: string;
  enabled: boolean;
}

const NAV: NavItem[] = [
  { label: "Analyze", href: "/", icon: "auto_awesome", enabled: true },
  { label: "Library", href: "/library", icon: "folder_open", enabled: true },
  { label: "Audit Log", href: "/audit", icon: "history", enabled: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  // The login page renders on its own, without the app chrome.
  if (pathname === "/login") {
    return (
      <div className="min-h-screen flex flex-col bg-off-white">
        <div
          className="h-1 w-full"
          style={{
            background:
              "linear-gradient(90deg, var(--color-blue-dark) 0%, var(--color-blue-light) 50%, var(--color-green-lightest) 100%)",
          }}
          aria-hidden
        />
        <main className="flex-1">
          <div className="mx-auto max-w-7xl px-6 sm:px-10 py-16">{children}</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-off-white">
      {/* Thin brand accent bar at the very top */}
      <div
        className="h-1 w-full"
        style={{
          background:
            "linear-gradient(90deg, var(--color-blue-dark) 0%, var(--color-blue-light) 50%, var(--color-green-lightest) 100%)",
        }}
        aria-hidden
      />
      <header className="border-b border-warm-white bg-off-white">
        <div className="mx-auto max-w-7xl px-6 sm:px-10 h-20 flex items-center justify-between">
          <Link href="/" className="group">
            <Logo />
          </Link>

          <nav className="hidden sm:flex items-center gap-2 text-sm font-semibold">
            {NAV.map((item) => {
              const active =
                item.enabled &&
                (item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/documents")
                  : pathname.startsWith(item.href));
              if (!item.enabled) {
                return (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-muted-neutral cursor-not-allowed"
                    title="Coming in a later screen"
                  >
                    <MaterialIcon name={item.icon} size={18} />
                    {item.label}
                  </span>
                );
              }
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={[
                    "inline-flex items-center gap-1.5 px-3 py-2 rounded-md transition-colors",
                    active
                      ? "bg-blue-dark/10 text-blue-dark"
                      : "text-dark-neutral hover:text-blue-dark hover:bg-warm-white",
                  ].join(" ")}
                >
                  <MaterialIcon name={item.icon} size={18} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full text-muted-neutral hover:text-blue-dark hover:bg-warm-white transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <MaterialIcon name="logout" size={20} />
            </button>
            <div className="hidden sm:block text-right leading-tight">
              <div className="text-sm font-semibold text-dark-neutral">
                {CURRENT_USER.name}
              </div>
              <div className="text-xs text-muted-neutral">
                {CURRENT_USER.role}
              </div>
            </div>
            <div
              className="w-10 h-10 rounded-full text-off-white flex items-center justify-center text-sm font-semibold shadow-sm"
              style={{
                background:
                  "linear-gradient(135deg, var(--color-blue-medium) 0%, var(--color-blue-dark) 100%)",
              }}
              aria-label={`Signed in as ${CURRENT_USER.name}`}
              title={CURRENT_USER.name}
            >
              {CURRENT_USER.initials}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-6 sm:px-10 py-10 sm:py-16">
          {children}
        </div>
      </main>

      <footer className="border-t border-warm-white">
        <div className="mx-auto max-w-7xl px-6 sm:px-10 py-6 text-xs text-muted-neutral flex items-center justify-between">
          <span>OneDigital · Practice Builder · Internal Use Only</span>
          <span>Prototype · v0.1</span>
        </div>
      </footer>

      {/* App-wide assistant (Cassidy), behind the login gate. */}
      <ChatPanel />
    </div>
  );
}
