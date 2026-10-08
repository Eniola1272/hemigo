import { ArrowDownLeft, Building2, CheckCircle2, WalletCards } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PayoutSetupForm } from "@/components/dashboard/payout-setup-form";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/utils";

export default async function PayoutsPage() {
  const { vendor } = await requireVendor();
  const settlements = await db.settlement.findMany({
    where: { vendorId: vendor.id },
    orderBy: { createdAt: "desc" },
  });

  const paid = settlements
    .filter((s) => s.status === "PAID")
    .reduce((sum, s) => sum + s.netKobo, 0);
  const pending = settlements
    .filter((s) => s.status === "PENDING" || s.status === "PROCESSING")
    .reduce((sum, s) => sum + s.netKobo, 0);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Payouts</h1>
        <p className="mt-1 text-slate-500">
          Your automated Paystack split settlement history, fees, and bank destination.
        </p>
      </div>

      {/* Hero Balance & Bank Status */}
      <section className="overflow-hidden rounded-[20px] bg-slate-950 p-6 text-white sm:p-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Pending payout balance
            </p>
            <h2 className="mt-2 text-4xl font-extrabold tracking-tight">{formatNaira(pending)}</h2>
            <div className="mt-4 flex items-center gap-2">
              <Badge tone="dark">DIRECT PAYSTACK SETTLEMENT</Badge>
              <span className="text-xs text-slate-400">Automated T+1 payouts</span>
            </div>
          </div>

          <div className="rounded-[14px] bg-white/10 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-3.5">
              <span className="grid size-11 place-items-center rounded-xl bg-white/10 text-white">
                <Building2 size={22} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-white truncate">
                  {vendor.bankName || "Bank setup pending"}
                </p>
                <p className="text-xs text-slate-300">
                  {vendor.accountNumber
                    ? `•••• ${vendor.accountNumber.slice(-4)} · ${vendor.accountName || "Verified"}`
                    : "Complete payout settings below to receive funds"}
                </p>
              </div>
              {vendor.paystackSubaccountCode && (
                <span
                  title="Paystack subaccount active"
                  className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300"
                >
                  <CheckCircle2 size={14} className="text-emerald-400" />
                  Active
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Stats & Bank Form */}
      <div className="grid gap-5 lg:grid-cols-[.7fr_1.3fr]">
        <div className="card flex flex-col justify-between p-6">
          <div>
            <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
              <WalletCards size={20} />
            </span>
            <p className="mt-4 text-3xl font-extrabold text-slate-900">{formatNaira(paid)}</p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Settled to Bank (Lifetime)
            </p>
          </div>
          <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            Funds from card and transfer checkouts split directly into your connected Nigerian bank.
          </div>
        </div>

        <PayoutSetupForm vendor={vendor} />
      </div>

      {/* Settlements Table */}
      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-bold text-slate-900">Settlement History</h2>
          <p className="text-xs text-slate-500">Itemized ledger of payments and platform fee deductions.</p>
        </div>

        {settlements.length ? (
          <div className="divide-y divide-slate-100">
            {settlements.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 p-5 transition hover:bg-slate-50/80 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                      item.status === "PAID"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    <ArrowDownLeft size={20} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900">
                        {item.providerReference ? `Ref: ${item.providerReference}` : "Automated Settlement"}
                      </p>
                      <Badge
                        tone={
                          item.status === "PAID"
                            ? "success"
                            : item.status === "PROCESSING"
                            ? "neutral"
                            : "warning"
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.settledAt
                        ? `Settled on ${item.settledAt.toLocaleDateString("en-NG", {
                            dateStyle: "medium",
                          })}`
                        : `Initiated on ${item.createdAt.toLocaleDateString("en-NG", {
                            dateStyle: "medium",
                          })}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-6 text-left sm:text-right">
                  <div className="text-xs text-slate-500">
                    <p>Gross: {formatNaira(item.grossKobo)}</p>
                    <p className="text-slate-400">
                      Fee: -{formatNaira(item.platformFeeKobo + item.providerFeeKobo)}
                    </p>
                  </div>
                  <div>
                    <strong className="text-base font-extrabold text-slate-950">
                      {formatNaira(item.netKobo)}
                    </strong>
                    <p className="text-[11px] font-semibold text-emerald-700">Net payout</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center text-slate-500">
            <p>Settlement records appear here automatically as customer orders are paid.</p>
          </div>
        )}
      </section>
    </div>
  );
}

