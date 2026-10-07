"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ShareInvoiceButton({ invoiceNumber }: { invoiceNumber: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareData = {
      title: `Invoice #${invoiceNumber} on Hemigo`,
      text: `Review and pay invoice #${invoiceNumber} on Hemigo:`,
      url: window.location.href,
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <Button tone="secondary" onClick={handleShare}>
      {copied ? <Check size={16} className="text-emerald-600" /> : <Share2 size={16} />}
      {copied ? "Copied" : "Share"}
    </Button>
  );
}
