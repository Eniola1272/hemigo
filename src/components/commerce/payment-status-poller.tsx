"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

export function PaymentStatusPoller({
  publicToken,
  initialPaid,
}: {
  publicToken: string;
  initialPaid: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [checking, setChecking] = useState(!initialPaid);
  const [attempts, setAttempts] = useState(0);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (initialPaid || timedOut) return;

    let active = true;
    let timer: NodeJS.Timeout;

    const checkStatus = async () => {
      try {
        const res = await fetch(`/api/orders/${publicToken}/status`);
        if (!res.ok) throw new Error("Status check failed");
        const data = (await res.json()) as { isPaid: boolean };

        if (!active) return;

        if (data.isPaid) {
          setChecking(false);
          startTransition(() => {
            router.refresh();
          });
          return;
        }

        setAttempts((prev) => {
          const next = prev + 1;
          if (next >= 12) {
            setTimedOut(true);
            setChecking(false);
          } else {
            timer = setTimeout(checkStatus, 2500);
          }
          return next;
        });
      } catch {
        if (!active) return;
        setAttempts((prev) => {
          const next = prev + 1;
          if (next >= 12) {
            setTimedOut(true);
            setChecking(false);
          } else {
            timer = setTimeout(checkStatus, 3000);
          }
          return next;
        });
      }
    };

    timer = setTimeout(checkStatus, 1500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [publicToken, initialPaid, timedOut, router]);

  const handleManualCheck = async () => {
    setChecking(true);
    try {
      const res = await fetch(`/api/orders/${publicToken}/status`);
      const data = (await res.json()) as { isPaid: boolean };
      if (data.isPaid) {
        startTransition(() => {
          router.refresh();
        });
      }
    } finally {
      setChecking(false);
    }
  };

  if (initialPaid) return null;

  return (
    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-center text-xs text-amber-900">
      {checking || isPending ? (
        <div className="flex items-center justify-center gap-2">
          <Loader2 size={15} className="animate-spin text-amber-700" />
          <span>Verifying payment with Paystack... (attempt {attempts + 1} of 12)</span>
        </div>
      ) : timedOut ? (
        <div className="space-y-2">
          <p>Confirmation is taking a moment. If your bank debited you, your order is safe.</p>
          <button
            type="button"
            onClick={handleManualCheck}
            className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 hover:underline"
          >
            <RefreshCw size={13} />
            Check status again
          </button>
        </div>
      ) : null}
    </div>
  );
}
