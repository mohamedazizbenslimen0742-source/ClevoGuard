"use client";

import { ChevronRight, Home } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { allNavigation } from "@/features/navigation/config";

export function Breadcrumb() {
  const pathname = usePathname();
  const current = allNavigation.find(({ href }) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href),
  );
  const label = current?.label ?? "Page";

  return (
    <nav aria-label="Fil d’Ariane" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {pathname !== "/" ? (
          <>
            <li className="hidden items-center sm:flex">
              <Link
                aria-label="Retour à la vue d’ensemble"
                className="rounded-md p-1 text-slate-400 transition-colors outline-none hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-cyan-500"
                href="/"
              >
                <Home aria-hidden="true" className="size-4" />
              </Link>
            </li>
            <li aria-hidden="true" className="hidden text-slate-300 sm:block">
              <ChevronRight className="size-4" />
            </li>
          </>
        ) : null}
        <li aria-current="page" className="truncate font-medium text-slate-700">
          {label}
        </li>
      </ol>
    </nav>
  );
}
