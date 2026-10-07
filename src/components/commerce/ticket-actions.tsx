"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Printer, Share2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TicketActions({
  ticketNumber,
  eventName,
}: {
  ticketNumber: string;
  eventName: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareData = {
      title: `Event Ticket: ${eventName}`,
      text: `Here is my Hemigo ticket #${ticketNumber} for ${eventName}!`,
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
    <div className="mt-6 flex flex-col gap-3 sm:flex-row print:hidden">
      <Button
        tone="secondary"
        className="flex-1 bg-white/10 text-white hover:bg-white/20 border-white/20"
        onClick={() => window.print()}
      >
        <Printer size={16} />
        Print / Save PDF
      </Button>

      <Button
        tone="secondary"
        className="flex-1 bg-white/10 text-white hover:bg-white/20 border-white/20"
        onClick={handleShare}
      >
        {copied ? <Check size={16} className="text-emerald-400" /> : <Share2 size={16} />}
        {copied ? "Link Copied!" : "Share Ticket"}
      </Button>

      <Link
        href="/purchases"
        className="inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold text-slate-400 transition hover:text-white"
      >
        <Ticket size={16} />
        My Purchases
      </Link>
    </div>
  );
}
