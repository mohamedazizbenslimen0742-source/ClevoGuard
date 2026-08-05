"use client";

import {
  Activity,
  Bot,
  Check,
  Clock3,
  DatabaseZap,
  KeyRound,
  Save,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useState } from "react";

import { useToast } from "@/components/feedback/toast-provider";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tooltip } from "@/components/ui/tooltip";
import type {
  AdminUserView,
  AuditEventView,
  LlmStatusView,
} from "@/domain/types";
import { cn } from "@/lib/cn";

type AdminTab = "users" | "audit" | "llm" | "retention";

const tabs: Array<{ icon: typeof UsersRound; id: AdminTab; label: string }> = [
  { id: "users", label: "Utilisateurs", icon: UsersRound },
  { id: "audit", label: "Activité d’audit", icon: Activity },
  { id: "llm", label: "Fournisseur LLM", icon: Bot },
  { id: "retention", label: "Rétention", icon: DatabaseZap },
];

const roleStyles = {
  ADMIN: "bg-violet-50 text-violet-700 ring-violet-600/15",
  ANALYST: "bg-blue-50 text-blue-700 ring-blue-600/15",
  VIEWER: "bg-slate-100 text-slate-700 ring-slate-600/15",
} as const;

function RoleBadge({ role }: { role: keyof typeof roleStyles }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        roleStyles[role],
      )}
    >
      {role}
    </span>
  );
}

export function AdministrationConsole({
  auditEvents,
  llmStatus,
  users: adminUsers,
}: {
  auditEvents: AuditEventView[];
  llmStatus: LlmStatusView | null;
  users: AdminUserView[];
}) {
  const [tab, setTab] = useState<AdminTab>("users");
  const [retention, setRetention] = useState("365");
  const [auditRetention, setAuditRetention] = useState("730");
  const { notify } = useToast();

  return (
    <div className="space-y-7">
      <PageHeader
        description="Contrôlez les accès, la traçabilité et les paramètres sensibles sans exposer de secrets."
        eyebrow="Gouvernance"
        title="Administration"
      />
      <div className="overflow-x-auto pb-1">
        <div
          aria-label="Sections d’administration"
          className="inline-flex min-w-max gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
          role="tablist"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <Button
                aria-controls={`admin-panel-${item.id}`}
                aria-selected={tab === item.id}
                className={cn(tab === item.id && "bg-slate-100 text-slate-950")}
                id={`admin-tab-${item.id}`}
                key={item.id}
                onClick={() => setTab(item.id)}
                role="tab"
                variant="ghost"
              >
                <Icon className="size-4" />
                {item.label}
              </Button>
            );
          })}
        </div>
      </div>

      <section
        aria-labelledby={`admin-tab-${tab}`}
        id={`admin-panel-${tab}`}
        role="tabpanel"
      >
        {tab === "users" ? (
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Utilisateurs et rôles</CardTitle>
              <CardDescription>
                Quatre identités fictives illustrent le contrôle d’accès prévu.
              </CardDescription>
            </CardHeader>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Utilisateur</th>
                    <th className="px-5 py-3.5">Rôle</th>
                    <th className="px-5 py-3.5">Statut</th>
                    <th className="px-5 py-3.5">Dernière activité</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminUsers.map((user) => (
                    <tr className="hover:bg-slate-50/70" key={user.id}>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">
                          {user.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {user.email}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <RoleBadge role={user.role} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge
                          status={
                            user.status === "Actif" ? "healthy" : "inactive"
                          }
                          label={user.status}
                        />
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {user.lastSeen}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <CardContent className="grid gap-3 md:hidden">
              {adminUsers.map((user) => (
                <div
                  className="rounded-xl border border-slate-200 p-4"
                  key={user.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-950">
                        {user.name}
                      </p>
                      <p className="mt-1 text-xs break-all text-slate-500">
                        {user.email}
                      </p>
                    </div>
                    <RoleBadge role={user.role} />
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <StatusBadge
                      status={user.status === "Actif" ? "healthy" : "inactive"}
                      label={user.status}
                    />
                    <span className="text-xs text-slate-500">
                      {user.lastSeen}
                    </span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {tab === "audit" ? (
          <Card>
            <CardHeader>
              <CardTitle>Journal d’activité</CardTitle>
              <CardDescription>
                Événements fictifs ordonnés du plus récent au plus ancien.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="space-y-1">
                {auditEvents.map((event) => (
                  <li
                    className="flex gap-4 rounded-xl p-3 hover:bg-slate-50"
                    key={event.id}
                  >
                    <div className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                      <Activity className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-semibold text-slate-900">
                          {event.action}
                        </p>
                        <span className="text-xs text-slate-500">
                          {event.date}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {event.actor} · {event.category}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        ) : null}

        {tab === "llm" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Bot className="size-5" />
                </div>
                <CardTitle>Fournisseur LLM</CardTitle>
                <CardDescription>
                  État réel du fournisseur configuré côté serveur.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-950">
                      {llmStatus?.provider ?? "mock"}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      Modèle : {llmStatus?.model ?? "clevoguard-mock"}
                    </p>
                  </div>
                  <StatusBadge
                    label={llmStatus?.reachable ? "Joignable" : "Indisponible"}
                    status={llmStatus?.reachable ? "healthy" : "inactive"}
                  />
                </div>

                {llmStatus?.demonstrationMode ? (
                  <div
                    className="rounded-xl border border-violet-200 bg-violet-50 p-4"
                    data-testid="demonstration-mode-banner"
                  >
                    <p className="text-sm font-semibold text-violet-900">
                      Mode démonstration
                    </p>
                    <p className="mt-1 text-sm leading-6 text-violet-900">
                      Les analyses sont produites localement, sans modèle de
                      langage et sans aucun appel réseau. Aucune clé n’est
                      requise : la plateforme est pleinement utilisable en
                      l’état. Les réponses restent cohérentes avec les données
                      du constat, mais elles ne constituent pas une analyse et
                      ne doivent pas être présentées comme telle.
                    </p>
                  </div>
                ) : null}

                <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                  {llmStatus?.message ??
                    "Fournisseur de démonstration actif : aucun appel externe n’est effectué."}
                </p>

                {llmStatus?.fallbackReason ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                    {llmStatus.fallbackReason}
                  </p>
                ) : null}

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    <KeyRound className="size-4" />
                    Clé API
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <code className="text-sm font-semibold text-slate-700">
                      {llmStatus?.keyHint ?? "Aucune clé requise"}
                    </code>
                    <Tooltip content="La valeur réelle n’est jamais transmise au navigateur">
                      <ShieldCheck className="size-4 text-emerald-600" />
                    </Tooltip>
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  Dernière vérification :{" "}
                  {llmStatus?.lastCheckedAt
                    ? new Date(llmStatus.lastCheckedAt).toLocaleString("fr-FR")
                    : "jamais"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Garde-fous actifs</CardTitle>
                <CardDescription>
                  Contraintes prévues pour l’intégration future.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {[
                    "Actions prédéfinies uniquement",
                    "Anonymisation avant transmission",
                    "Journalisation des demandes",
                    "Validation humaine obligatoire",
                  ].map((item) => (
                    <li
                      className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm font-medium text-slate-700"
                      key={item}
                    >
                      <Check className="size-4 text-emerald-600" />
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {tab === "retention" ? (
          <Card className="max-w-3xl">
            <CardHeader>
              <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Clock3 className="size-5" />
              </div>
              <CardTitle>Politique de rétention</CardTitle>
              <CardDescription>
                Ces valeurs restent locales pendant la Phase 2 et ne déclenchent
                aucune suppression.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-slate-700">
                    Scans et vulnérabilités
                  </span>
                  <Select
                    onChange={(event) => setRetention(event.target.value)}
                    value={retention}
                  >
                    <option value="90">90 jours</option>
                    <option value="180">180 jours</option>
                    <option value="365">1 an</option>
                    <option value="1095">3 ans</option>
                  </Select>
                </label>
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-slate-700">
                    Journal d’audit
                  </span>
                  <Select
                    onChange={(event) => setAuditRetention(event.target.value)}
                    value={auditRetention}
                  >
                    <option value="365">1 an</option>
                    <option value="730">2 ans</option>
                    <option value="1825">5 ans</option>
                  </Select>
                </label>
              </div>
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-700">
                  Justification
                </span>
                <Input defaultValue="Politique interne de conservation des preuves de sécurité" />
              </label>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
                La suppression automatique sera disponible uniquement après mise
                en place de la base de données et d’un mécanisme de confirmation
                auditable.
              </div>
              <Button
                onClick={() =>
                  notify({
                    title: "Politique enregistrée",
                    description: `Rétention locale : ${retention} jours, audit : ${auditRetention} jours.`,
                    tone: "success",
                  })
                }
              >
                <Save className="size-4" />
                Enregistrer la politique
              </Button>
            </CardContent>
          </Card>
        ) : null}
      </section>
    </div>
  );
}
