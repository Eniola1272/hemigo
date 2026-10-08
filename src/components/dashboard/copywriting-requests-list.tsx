"use client";

import { useState } from "react";
import { Check, Copy, FileText, Sparkles, Clock, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type DeliverablesData = {
  headline?: string;
  pitch?: string;
  whatsappBroadcast?: string;
  instagramCaption?: string;
  callToAction?: string;
  [key: string]: unknown;
};

export type PastCopywritingRequest = {
  id: string;
  audience: string;
  tone: string;
  notes?: string | null;
  status: "REQUESTED" | "IN_REVIEW" | "DELIVERED" | "CANCELLED";
  isFree: boolean;
  createdAt: string;
  windowName?: string | null;
  deliverables?: DeliverablesData | null;
};

function CopySnippet({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
        >
          {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{text}</p>
    </div>
  );
}

export function CopywritingRequestsList({
  requests,
}: {
  requests: PastCopywritingRequest[];
}) {
  if (requests.length === 0) return null;

  return (
    <div className="mt-10 space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">Your Copywriting Requests</h2>
        <p className="mt-1 text-sm text-slate-500">
          Track current reviews and grab delivered launch copy ready to paste into your store or social channels.
        </p>
      </div>

      <div className="space-y-5">
        {requests.map((req) => (
          <div key={req.id} className="card p-6 transition">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-slate-900">{req.tone} Tone</p>
                  {req.windowName && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {req.windowName}
                    </span>
                  )}
                  {req.isFree && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                      Free Trial
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Submitted {new Date(req.createdAt).toLocaleDateString("en-NG", { dateStyle: "medium" })}
                </p>
              </div>

              <Badge
                tone={
                  req.status === "DELIVERED"
                    ? "success"
                    : req.status === "IN_REVIEW"
                    ? "neutral"
                    : req.status === "REQUESTED"
                    ? "warning"
                    : "neutral"
                }
              >
                {req.status === "DELIVERED"
                  ? "Delivered ✨"
                  : req.status === "IN_REVIEW"
                  ? "In Review"
                  : req.status === "REQUESTED"
                  ? "Brief Received"
                  : "Cancelled"}
              </Badge>
            </div>

            <div className="mt-4 text-xs text-slate-600 space-y-1">
              <p><strong>Audience:</strong> {req.audience}</p>
              {req.notes && <p><strong>Notes:</strong> {req.notes}</p>}
            </div>

            {/* If Delivered */}
            {req.status === "DELIVERED" && req.deliverables && (
              <div className="mt-5 rounded-2xl bg-indigo-50/50 p-5 border border-indigo-100/70">
                <div className="flex items-center gap-2 text-indigo-900 font-bold text-sm mb-4">
                  <Sparkles size={16} className="text-indigo-600" />
                  Delivered Sales Copy
                </div>

                <div className="grid gap-3">
                  {req.deliverables.headline && (
                    <CopySnippet label="Storefront Headline" text={req.deliverables.headline} />
                  )}
                  {req.deliverables.pitch && (
                    <CopySnippet label="Product Pitch" text={req.deliverables.pitch} />
                  )}
                  {req.deliverables.whatsappBroadcast && (
                    <CopySnippet label="WhatsApp Broadcast Message" text={req.deliverables.whatsappBroadcast} />
                  )}
                  {req.deliverables.instagramCaption && (
                    <CopySnippet label="Instagram Caption" text={req.deliverables.instagramCaption} />
                  )}
                  {req.deliverables.callToAction && (
                    <CopySnippet label="Call-To-Action (CTA)" text={req.deliverables.callToAction} />
                  )}
                </div>
              </div>
            )}

            {/* If still processing */}
            {req.status !== "DELIVERED" && req.status !== "CANCELLED" && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
                <Clock size={16} className="text-amber-600 shrink-0" />
                <span>
                  Our copywriting team is crafting your launch pitch. Your copy will appear right here within 24-48 hours.
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
