import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "@/components/nav/Sidebar";
import { BottomNav } from "@/components/nav/BottomNav";
import { UserMenu } from "@/components/nav/UserMenu";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  // Read name/email fresh from the DB rather than trusting the JWT session —
  // the session token only refreshes on next login, so a profile edit on
  // /settings wouldn't be reflected here until re-login otherwise.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true },
  });

  return (
    <div className="flex min-h-full flex-1">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3">К содержанию</a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
          <span className="flex items-center gap-2 md:hidden">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-fuel text-sm font-bold text-fuel-foreground">
              F
            </span>
            <span className="text-sm font-semibold">Fuel</span>
          </span>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <UserMenu name={user?.name ?? null} email={user?.email ?? session.user.email ?? ""} />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
