"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { SidebarNavigation } from "@/components/layout/sidebar-navigation";
import { Button } from "@/components/ui/button";
import type { AuthenticatedUser } from "@/domain/types";
import { UserMenu, UserMenuCompact } from "@/features/auth/user-menu";
import { cn } from "@/lib/cn";

interface DesktopSidebarProps {
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  user: AuthenticatedUser;
}

export function DesktopSidebar({
  collapsed,
  onCollapsedChange,
  user,
}: DesktopSidebarProps) {
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-white/[0.06] bg-[#0b2035] text-white shadow-[12px_0_32px_rgba(15,23,42,0.06)] transition-[width] duration-200 md:flex",
        collapsed ? "w-[76px]" : "w-[252px]",
      )}
    >
      <div
        className={cn(
          "flex h-[72px] items-center border-b border-white/[0.07] px-4",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <Logo compact={collapsed} inverse />
        {!collapsed ? (
          <Button
            aria-label="Réduire la navigation"
            className="size-9 min-h-9 text-slate-400 hover:bg-white/[0.07] hover:text-white focus-visible:ring-cyan-400 focus-visible:ring-offset-[#0b2035]"
            onClick={() => onCollapsedChange(true)}
            size="icon"
            variant="ghost"
          >
            <PanelLeftClose aria-hidden="true" className="size-[18px]" />
          </Button>
        ) : null}
      </div>
      <SidebarNavigation collapsed={collapsed} />
      <div className="space-y-3 border-t border-white/[0.07] p-3">
        {collapsed ? (
          <>
            <Button
              aria-label="Développer la navigation"
              className="mx-auto text-slate-400 hover:bg-white/[0.07] hover:text-white focus-visible:ring-cyan-400 focus-visible:ring-offset-[#0b2035]"
              onClick={() => onCollapsedChange(false)}
              size="icon"
              variant="ghost"
            >
              <PanelLeftOpen aria-hidden="true" className="size-[18px]" />
            </Button>
            <UserMenuCompact user={user} />
          </>
        ) : (
          <UserMenu user={user} />
        )}
      </div>
    </aside>
  );
}
