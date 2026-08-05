import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Logo } from "@/components/brand/logo";
import { LoginForm } from "@/features/auth/login-form";
import { getCurrentUser } from "@/server/auth/guards";

export const metadata: Metadata = {
  title: "Connexion — ClevoGuard",
  description: "Accès sécurisé à la plateforme de gestion des vulnérabilités.",
};

export default async function LoginPage() {
  // Une session déjà valide n'a aucune raison de revoir le formulaire.
  if (await getCurrentUser()) redirect("/");

  return (
    <main className="grid min-h-dvh place-items-center bg-[#f5f7fa] px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-6 text-2xl font-bold tracking-[-0.02em] text-slate-950">
            Connexion à votre espace
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Gestion intelligente des vulnérabilités
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
          <LoginForm />
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <ShieldCheck
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-emerald-700"
          />
          <p className="text-xs leading-5 text-emerald-900">
            Plateforme sécurisée. Les accès sont journalisés et les données de
            scan restent hébergées sur votre infrastructure.
          </p>
        </div>
      </div>
    </main>
  );
}
