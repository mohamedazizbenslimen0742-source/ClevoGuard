"use client";

import { useState, type ReactNode } from "react";

import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { MobileSidebar } from "@/components/layout/mobile-sidebar";
import { TopNavigation } from "@/components/layout/top-navigation";
import type { AuthenticatedUser } from "@/domain/types";

export function AppShell({
  children,
  user,
}: {
  children: ReactNode;
  user: AuthenticatedUser;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-dvh bg-[#f5f7fa]">
      <DesktopSidebar
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        user={user}
      />
      <MobileSidebar
        onOpenChange={setMobileOpen}
        open={mobileOpen}
        user={user}
      />
      <div className="min-w-0 flex-1">
        <TopNavigation
          onOpenNavigation={() => setMobileOpen(true)}
          user={user}
        />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
