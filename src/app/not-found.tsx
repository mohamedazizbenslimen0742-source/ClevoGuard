import Link from "next/link";
import { ShieldX } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 p-6">
      <div className="w-full max-w-lg text-center">
        <Logo className="mb-10 justify-center" />
        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-700">
          <ShieldX aria-hidden="true" className="size-7" />
        </div>
        <p className="mt-6 text-sm font-semibold text-blue-700">Erreur 404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Page introuvable
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Cette destination n’existe pas ou n’est pas encore disponible dans
          ClevoGuard.
        </p>
        <Link className={cn(buttonVariants(), "mt-7")} href="/">
          Retour à la vue d’ensemble
        </Link>
      </div>
    </main>
  );
}
