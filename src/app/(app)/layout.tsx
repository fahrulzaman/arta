import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

async function AuthGuard({ children }: { children: ReactNode }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return <AppShell user={user}>{children}</AppShell>;
}

function AppShellSkeleton() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:border-r md:border-border md:bg-surface md:p-5">
        <div className="h-8 w-28 animate-pulse rounded-lg bg-surface-muted" />
        <div className="mt-6 h-10 w-full animate-pulse rounded-xl bg-surface-muted" />
        <div className="mt-6 space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-10 w-full animate-pulse rounded-xl bg-surface-muted"
            />
          ))}
        </div>
      </div>
      <main className="md:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="h-32 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      </main>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthGuard>{children}</AuthGuard>
    </Suspense>
  );
}
