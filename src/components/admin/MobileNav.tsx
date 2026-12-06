"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/admin/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/admin/ui/sheet";
import AdminNav from "./AdminNav";
import { LogoFull } from "@/components/brand/Logo";

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Ouvrir le menu">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 [--logo-fg:var(--foreground)]">
            <LogoFull className="h-9 w-auto" />
            <span className="sr-only">Sneakly Shop</span>
            <span className="text-sm font-semibold text-muted-foreground">Admin</span>
          </SheetTitle>
          <SheetDescription className="sr-only">Menu de l&apos;administration</SheetDescription>
        </SheetHeader>
        <div className="px-3">
          <AdminNav onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
