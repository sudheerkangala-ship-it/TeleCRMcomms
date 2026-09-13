import { getCurrentUser } from '@/lib/auth/session';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { NavProgressBar } from '@/components/layout/nav-progress';
import { redirect } from 'next/navigation';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-50 dark:bg-zinc-950 font-sans antialiased text-zinc-900 dark:text-zinc-100">
      {/* Top Route Navigation Bar */}
      <NavProgressBar />

      {/* Persistent Left Sidebar */}
      <Sidebar role={user.role} />

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header user={user} />
        <main className="flex-1 overflow-y-auto px-3.5 py-2.5 sm:px-4 sm:py-3">
          <div className="w-full space-y-3.5">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
