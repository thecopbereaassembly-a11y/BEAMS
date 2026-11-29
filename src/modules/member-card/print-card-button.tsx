"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintCardButton() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => window.print()}
      className="print:hidden"
    >
      <Printer aria-hidden className="h-4 w-4" />
      Print card
    </Button>
  );
}
