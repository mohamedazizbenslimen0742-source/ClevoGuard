"use client";

import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { Toast } from "radix-ui";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

type ToastTone = "success" | "info" | "error";

interface ToastInput {
  description?: string;
  title: string;
  tone?: ToastTone;
}

interface ToastEntry extends ToastInput {
  id: number;
}

interface ToastContextValue {
  notify: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const notify = useCallback((input: ToastInput) => {
    setToasts((current) => [
      ...current,
      { ...input, id: Date.now() + current.length },
    ]);
  }, []);

  const contextValue = useMemo(() => ({ notify }), [notify]);

  return (
    <Toast.Provider duration={5000} swipeDirection="right">
      <ToastContext.Provider value={contextValue}>
        {children}
      </ToastContext.Provider>
      {toasts.map((item) => {
        const tone = item.tone ?? "info";
        const Icon =
          tone === "success"
            ? CheckCircle2
            : tone === "error"
              ? TriangleAlert
              : Info;

        return (
          <Toast.Root
            className={cn(
              "grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-xl border bg-white p-4 shadow-xl data-[state=closed]:animate-[toast-out_150ms_ease-in] data-[state=open]:animate-[toast-in_200ms_ease-out]",
              tone === "error" ? "border-red-200" : "border-slate-200",
            )}
            key={item.id}
            onOpenChange={(open) => {
              if (!open)
                setToasts((current) =>
                  current.filter(({ id }) => id !== item.id),
                );
            }}
          >
            <Icon
              aria-hidden="true"
              className={cn("mt-0.5 size-5", {
                "text-blue-600": tone === "info",
                "text-emerald-600": tone === "success",
                "text-red-600": tone === "error",
              })}
            />
            <div>
              <Toast.Title className="text-sm font-semibold text-slate-950">
                {item.title}
              </Toast.Title>
              {item.description ? (
                <Toast.Description className="mt-1 text-sm leading-5 text-slate-600">
                  {item.description}
                </Toast.Description>
              ) : null}
            </div>
            <Toast.Close
              aria-label="Fermer la notification"
              className="rounded-md p-1 text-slate-400 outline-none hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <X aria-hidden="true" className="size-4" />
            </Toast.Close>
          </Toast.Root>
        );
      })}
      <Toast.Viewport className="fixed right-0 bottom-0 z-[100] flex w-full max-w-sm flex-col gap-2 p-4 outline-none" />
    </Toast.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context)
    throw new Error("useToast doit être utilisé dans ToastProvider");
  return context;
}
