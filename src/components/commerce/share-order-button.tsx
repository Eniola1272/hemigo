"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ShareOrderButton({
  orderNumber,
  vendorName,
}: {
  orderNumber: string;
  vendorName: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareData = {
      title: `Order #${orderNumber} on Hemigo`,
      text: `I just placed an order with ${vendorName} on Hemigo!`,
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
      // ignore clipboard error
    }
  };

  return (
    <Button tone="ghost" className="mt-2 w-full" onClick={handleShare}>
      {copied ? <Check size={16} className="text-emerald-600" /> : <Share2 size={16} />}
      {copied ? "Link copied to clipboard!" : "Share order"}
    </Button>
  );
}
