"use client";

import { Menu, ShieldCheck } from "lucide-react";

import { Breadcrumb } from "@/components/layout/breadcrumb";
import { Button } from "@/components/ui/button";
import type { AuthenticatedUser } from "@/domain/types";

function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("fr"))
    .join("");
}

export function TopNavigation({
  onOpenNavigation,
  user,
}: {
  onOpenNavigation: () => void;
  user: AuthenticatedUser;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <Button
        aria-label="Ouvrir la navigation"
        className="shrink-0 md:hidden"
        onClick={onOpenNavigation}
        size="icon"
        variant="ghost"
      >
        <Menu aria-hidden="true" className="size-5" />
      </Button>
      <Breadcrumb />
      <div className="ml-auto flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 sm:flex">
          <ShieldCheck
            aria-hidden="true"
            className="size-3.5 text-emerald-700"
          />
          <span className="text-xs font-semibold text-emerald-800">
            {user.organizationName}
          </span>
        </div>
        <div
          aria-label={`Connecté en tant que ${user.name}`}
          className="grid size-9 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white shadow-sm ring-2 ring-white"
          title={user.email}
        >
          {initials(user.name)}
        </div>
      </div>
    </header>
  );
}
