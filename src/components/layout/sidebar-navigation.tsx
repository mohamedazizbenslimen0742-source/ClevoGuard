"use client";

import { Tooltip } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  primaryNavigation,
  secondaryNavigation,
  type NavigationItem,
} from "@/features/navigation/config";
import { cn } from "@/lib/cn";

interface SidebarNavigationProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

function NavigationLink({
  collapsed,
  item,
  onNavigate,
}: SidebarNavigationProps & { item: NavigationItem }) {
  const pathname = usePathname();
  const active =
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  const Icon = item.icon;

  const link = (
    <Link
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cn(
        "group relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b2035]",
        active
          ? "bg-white/10 text-white"
          : "text-slate-300 hover:bg-white/[0.06] hover:text-white",
        collapsed && "justify-center px-0",
      )}
      href={item.href}
      onClick={onNavigate}
    >
      {active ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-2 left-0 w-0.5 rounded-r-full bg-cyan-400"
        />
      ) : null}
      <Icon
        aria-hidden="true"
        className={cn(
          "size-[18px] shrink-0",
          active
            ? "text-cyan-300"
            : "text-slate-400 group-hover:text-slate-200",
        )}
        strokeWidth={2}
      />
      {!collapsed ? <span className="truncate">{item.label}</span> : null}
    </Link>
  );

  if (!collapsed) return link;

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          className="z-[70] rounded-md bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
          side="right"
          sideOffset={10}
        >
          {item.label}
          <Tooltip.Arrow className="fill-slate-950" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function SidebarNavigation({
  collapsed = false,
  onNavigate,
}: SidebarNavigationProps) {
  return (
    <Tooltip.Provider delayDuration={250}>
      <nav
        aria-label="Navigation principale"
        className="flex flex-1 flex-col overflow-y-auto px-3 py-4"
      >
        {/*
          La barre latérale est sombre : `slate-500` n'y atteindrait que 3,4:1,
          sous le seuil AA de 4,5:1. `slate-400` porte le rapport à 6,6:1 et
          s'aligne sur les autres textes secondaires de la barre.
        */}
        {!collapsed ? (
          <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
            Pilotage
          </p>
        ) : null}
        <div className="space-y-1">
          {primaryNavigation.map((item) => (
            <NavigationLink
              collapsed={collapsed}
              item={item}
              key={item.href}
              onNavigate={onNavigate}
            />
          ))}
        </div>
        <div className="mt-auto space-y-1 border-t border-white/[0.07] pt-4">
          {secondaryNavigation.map((item) => (
            <NavigationLink
              collapsed={collapsed}
              item={item}
              key={item.href}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </nav>
    </Tooltip.Provider>
  );
}
