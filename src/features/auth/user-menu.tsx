"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import type { AuthenticatedUser } from "@/domain/types";
import { signOutAction } from "@/features/auth/actions";

function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("fr"))
    .join("");
}

const roleLabels: Record<AuthenticatedUser["role"], string> = {
  ADMIN: "Administrateur",
  ANALYST: "Analyste",
  VIEWER: "Lecteur",
};

export function UserMenu({ user }: { user: AuthenticatedUser }) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.04] p-3">
      <div className="flex items-center gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-cyan-400/10 text-xs font-bold text-cyan-300">
          {initials(user.name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-slate-100">
            {user.name}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-400">
            {roleLabels[user.role]}
          </p>
        </div>
      </div>
      <Button
        className="mt-3 w-full justify-start gap-2 text-slate-300 hover:bg-white/[0.07] hover:text-white focus-visible:ring-cyan-400 focus-visible:ring-offset-[#0b2035]"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            // La promesse doit être attendue à l'intérieur de la transition :
            // l'abandonner empêcherait Next.js de traiter la redirection
            // renvoyée par la Server Action.
            await signOutAction();
          })
        }
        size="sm"
        variant="ghost"
      >
        <LogOut aria-hidden="true" className="size-4" />
        {isPending ? "Déconnexion…" : "Se déconnecter"}
      </Button>
    </div>
  );
}

/** Variante compacte utilisée lorsque la navigation est réduite. */
export function UserMenuCompact({ user }: { user: AuthenticatedUser }) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        aria-label={`${user.name} · ${roleLabels[user.role]}`}
        className="grid size-9 place-items-center rounded-lg bg-cyan-400/10 text-xs font-bold text-cyan-300"
        title={`${user.name} · ${roleLabels[user.role]}`}
      >
        {initials(user.name)}
      </div>
      <Button
        aria-label="Se déconnecter"
        className="text-slate-400 hover:bg-white/[0.07] hover:text-white focus-visible:ring-cyan-400 focus-visible:ring-offset-[#0b2035]"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            // La promesse doit être attendue à l'intérieur de la transition :
            // l'abandonner empêcherait Next.js de traiter la redirection
            // renvoyée par la Server Action.
            await signOutAction();
          })
        }
        size="icon"
        variant="ghost"
      >
        <LogOut aria-hidden="true" className="size-[18px]" />
      </Button>
    </div>
  );
}
