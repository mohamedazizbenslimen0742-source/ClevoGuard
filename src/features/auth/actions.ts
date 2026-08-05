"use server";

import { redirect } from "next/navigation";

import { signIn, signOut } from "@/server/services/auth.service";

export interface LoginFormState {
  error: string | null;
}

/**
 * Les identifiants ne transitent que par cette action serveur : aucune route
 * publique n'expose la vérification de mot de passe, et le rôle de la personne
 * connectée n'est jamais transmis par le navigateur.
 */
export async function signInAction(
  _previousState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const outcome = await signIn({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!outcome.success) {
    return { error: outcome.message ?? "La connexion a échoué." };
  }

  // `redirect` lève une exception de contrôle interprétée par Next.js : elle
  // doit rester en dehors de tout bloc try/catch.
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect("/connexion");
}
