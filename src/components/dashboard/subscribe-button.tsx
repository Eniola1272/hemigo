"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
export function SubscribeButton({ pendingReference }: { pendingReference: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    setBusy(true);
    setMessage("");
    try {
      const action = pendingReference ? "verify" : "subscribe";
      const response = await fetch(`/api/dashboard/billing/${action}`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not complete the request.");
      if (!pendingReference) {
        window.location.assign(result.authorization_url);
        return;
      }
      if (result.status === "active" || result.status === "unchanged") router.refresh();
      else if (result.status === "failed") {
        setMessage("Paystack reported that this payment failed. If you were debited, contact support before retrying.");
        router.refresh();
      } else {
        setMessage("Payment is not confirmed yet. If you were debited, keep your reference and contact support.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not complete the request.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-3">
    {pendingReference && <div className="space-y-1">
      <p>Already paid? Check your existing payment here.</p>
      <p className="break-all text-slate-500">Reference {pendingReference}</p>
    </div>}
    <Button type="button" onClick={() => void run()} disabled={busy} size="lg">
      {busy ? (pendingReference ? "Checking payment…" : "Opening Paystack…") : (pendingReference ? "Check payment" : "Start ₦1,000/month")}
    </Button>
    {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
  </div>;
}
