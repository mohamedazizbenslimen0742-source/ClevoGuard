import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ToastProvider } from "@/components/feedback/toast-provider";

import "./globals.css";

export const metadata: Metadata = {
  applicationName: "ClevoGuard",
  description:
    "Plateforme professionnelle de gestion des vulnérabilités pour les équipes SOC et Blue Team.",
  icons: { icon: "/brand/clevoguard-mark.svg" },
  title: {
    default: "ClevoGuard — Gestion des vulnérabilités",
    template: "%s · ClevoGuard",
  },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#0b2035",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
