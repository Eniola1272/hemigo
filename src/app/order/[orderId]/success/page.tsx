import { notFound } from "next/navigation";
import { Check, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/utils";
import { PaymentStatusPoller } from "@/components/commerce/payment-status-poller";
import { ShareOrderButton } from "@/components/commerce/share-order-button";

export default async function SuccessPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const order = await db.order.findUnique({
    where: { publicToken: orderId },
    include: { vendor: true },
  });

  if (!order) notFound();
  const paid = order.status === "PAID";

  return (
    <main className="min-h-screen bg-indigo-50 px-4 py-8">
      <div className="mx-auto max-w-xl">
        <div className="mb-8 text-center">
          <Logo className="justify-center" />
        </div>
        <section className="overflow-hidden rounded-[20px] bg-white text-center shadow-xl">
          <div className={`${paid ? "bg-emerald-500" : "bg-amber-500"} px-6 py-12 text-white`}>
            <span className="mx-auto grid size-20 place-items-center rounded-full bg-white/20">
              {paid ? <Check size={40} /> : <Clock3 size={40} />}
            </span>
            <h1 className="mt-5 text-4xl font-bold">
              {paid ? "You’re in 🎉" : "Confirming payment"}
            </h1>
            <p className="mt-2">
              {paid
                ? "Your order has been confirmed."
                : "We’ll update this page as soon as Paystack confirms."}
            </p>
          </div>
          <div className="p-6 sm:p-8">
            <PaymentStatusPoller publicToken={order.publicToken} initialPaid={paid} />
            <p className="eyebrow text-slate-400 mt-4">Order number</p>
            <p className="mt-2 text-2xl font-bold">#{order.orderNumber}</p>
            <div className="mt-7 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-5 text-left">
              <div>
                <p className="text-xs text-slate-500">Vendor</p>
                <p className="mt-1 text-sm font-bold">{order.vendor.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total</p>
                <p className="mt-1 text-sm font-bold">{formatNaira(order.totalKobo)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Fulfillment</p>
                <p className="mt-1 text-sm font-bold">{order.fulfillmentType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <p className="mt-1 text-sm font-bold">{order.status}</p>
              </div>
            </div>
            <Button href={`/order/${order.publicToken}`} size="lg" className="mt-6 w-full">
              View order
            </Button>
            {paid && (
              <Button
                href={`/receipt/${order.publicToken}`}
                tone="secondary"
                className="mt-2 w-full"
              >
                Download receipt
              </Button>
            )}
            <ShareOrderButton
              orderNumber={order.orderNumber}
              vendorName={order.vendor.name}
            />
          </div>
        </section>
      </div>
    </main>
  );
}

