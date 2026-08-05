"use client";

import { Dialog } from "radix-ui";
import { X } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { SidebarNavigation } from "@/components/layout/sidebar-navigation";
import { Button } from "@/components/ui/button";
import type { AuthenticatedUser } from "@/domain/types";
import { UserMenu } from "@/features/auth/user-menu";

interface MobileSidebarProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  user: AuthenticatedUser;
}

export function MobileSidebar({
  onOpenChange,
  open,
  user,
}: MobileSidebarProps) {
  return (
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] data-[state=closed]:animate-[fade-out_150ms_ease-in] data-[state=open]:animate-[fade-in_150ms_ease-out] md:hidden" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(84vw,300px)] flex-col bg-[#0b2035] text-white shadow-2xl outline-none data-[state=closed]:animate-[slide-out-left_180ms_ease-in] data-[state=open]:animate-[slide-in-left_200ms_ease-out] md:hidden">
          <Dialog.Title className="sr-only">Navigation ClevoGuard</Dialog.Title>
          <div className="flex h-[72px] items-center justify-between border-b border-white/[0.07] px-4">
            <Logo inverse />
            <Dialog.Close asChild>
              <Button
                aria-label="Fermer la navigation"
                className="text-slate-400 hover:bg-white/[0.07] hover:text-white focus-visible:ring-cyan-400 focus-visible:ring-offset-[#0b2035]"
                size="icon"
                variant="ghost"
              >
                <X aria-hidden="true" className="size-5" />
              </Button>
            </Dialog.Close>
          </div>
          <SidebarNavigation onNavigate={() => onOpenChange(false)} />
          <div className="border-t border-white/[0.07] p-3">
            <UserMenu user={user} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
