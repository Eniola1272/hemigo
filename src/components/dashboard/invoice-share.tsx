"use client";

import { useState } from "react";
import { Download, FileText, ImageIcon, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createInvoiceFile, type InvoiceExport } from "@/lib/invoice-export";

export function InvoiceShare({ invoice }: { invoice: InvoiceExport }) {
  const [includeBank, setIncludeBank] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function prepare(format: "png" | "pdf") {
    setBusy(true);
    setFile(null);
    setError("");
    try {
      setFile(await createInvoiceFile({ ...invoice, bank: includeBank ? invoice.bank : null }, format));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare the invoice.");
    } finally {
      setBusy(false);
    }
  }

  function download(file: File) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function share(file: File) {
    setError("");
    try {
      await navigator.share({ files: [file], title: `Invoice ${invoice.number}` });
    } catch (cause) {
      if (!(cause instanceof Error && cause.name === "AbortError")) {
        setError("Sharing failed. Download the file to attach it in WhatsApp or email.");
      }
    }
  }

  const canShare = file && typeof navigator !== "undefined" && typeof navigator.share === "function" &&
    navigator.canShare?.({ files: [file] });

  return (
    <section id="share-invoice" aria-labelledby="invoice-share-title" className="scroll-mt-24 space-y-3 rounded-xl border border-slate-200 p-4">
      <h2 id="invoice-share-title" className="font-bold">Share invoice</h2>
      <p className="text-slate-600">Prepare an image or PDF with the order details and total.</p>
      {invoice.bank && invoice.paymentUrl && (
        <label className="flex items-start gap-2 text-slate-700">
          <input className="mt-1" type="checkbox" checked={includeBank} disabled={busy} onChange={(event) => {
            setIncludeBank(event.target.checked);
            setFile(null);
            setError("");
          }} />
          <span>Include my bank details for direct transfer. Confirm transfers separately.</span>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" tone="secondary" disabled={busy} onClick={() => void prepare("png")}><ImageIcon size={16} /> Prepare image</Button>
        <Button type="button" tone="secondary" disabled={busy} onClick={() => void prepare("pdf")}><FileText size={16} /> Prepare PDF</Button>
      </div>
      <div aria-live="polite">
        {busy && <p>Preparing invoice…</p>}
        {error && <p className="text-red-700">{error}</p>}
        {file && (
          <div className="space-y-2">
            <p className="break-all text-slate-600">{file.name} is ready.</p>
            <div className="flex flex-wrap gap-2">
              {canShare && <Button type="button" onClick={() => void share(file)}><Share2 size={16} /> Share file</Button>}
              <Button type="button" tone="secondary" onClick={() => download(file)}><Download size={16} /> Download file</Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
