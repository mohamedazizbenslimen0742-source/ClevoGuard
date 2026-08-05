"use client";

import { AlertCircle, LoaderCircle, LogIn } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInAction, type LoginFormState } from "@/features/auth/actions";

const initialState: LoginFormState = { error: null };

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    signInAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error !== null ? (
        <div
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3"
          role="alert"
        >
          <AlertCircle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-red-700"
          />
          <p className="text-sm leading-6 text-red-800">{state.error}</p>
        </div>
      ) : null}

      <div className="space-y-2">
        <label
          className="block text-sm font-semibold text-slate-800"
          htmlFor="email"
        >
          Adresse e-mail
        </label>
        <Input
          autoComplete="username"
          disabled={isPending}
          id="email"
          name="email"
          placeholder="prenom.nom@exemple.fr"
          required
          type="email"
        />
      </div>

      <div className="space-y-2">
        <label
          className="block text-sm font-semibold text-slate-800"
          htmlFor="password"
        >
          Mot de passe
        </label>
        <Input
          autoComplete="current-password"
          disabled={isPending}
          id="password"
          name="password"
          placeholder="••••••••••••"
          required
          type="password"
        />
      </div>

      <Button className="w-full" disabled={isPending} type="submit">
        {isPending ? (
          <>
            <LoaderCircle
              aria-hidden="true"
              className="size-4 animate-spin"
              strokeWidth={2.5}
            />
            Connexion en cours…
          </>
        ) : (
          <>
            <LogIn aria-hidden="true" className="size-4" strokeWidth={2.5} />
            Se connecter
          </>
        )}
      </Button>
    </form>
  );
}
