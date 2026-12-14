import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Mail, MessageSquare, Phone, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FulfillButton } from "@/components/dashboard/fulfill-button";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/utils";
import { getAppUrl } from "@/lib/url";
import { InvoiceShare } from "@/components/dashboard/invoice-share";

export default async function OrderDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  const order = await db.order.findFirst({
    where: { id, vendorId: vendor.id },
    include: {
      items: true,
      invoice: true,
      payments: { where: { status: "SUCCESS" }, take: 1 },
    },
  });

  if (!order) notFound();

  const invoice = order.invoice;
  const now = new Date();
  const payable = invoice?.status === "UNPAID" && invoice.dueAt > now &&
    order.status === "RESERVED" && Boolean(order.customerEmail) &&
    (!order.reservationExpiresAt || order.reservationExpiresAt > now);
  const displayDate = new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos",
  });

  const cleanPhone = order.customerPhone?.replace(/\D/g, "");
  const waPhone = cleanPhone?.startsWith("0") ? `234${cleanPhone.slice(1)}` : cleanPhone;
  const waMessage = encodeURIComponent(
    `Hello ${order.customerName}, reaching out regarding your order #${order.orderNumber} on Hemigo (${vendor.name}).`
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Button href="/dashboard/orders" tone="ghost" className="-ml-3">
        <ArrowLeft size={16} />
        All orders
      </Button>

      <div className="card overflow-hidden">
        <div className="border-b p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="eyebrow text-indigo-700">Order details</p>
              <h1 className="mt-2 text-3xl font-bold">#{order.orderNumber}</h1>
              <p className="mt-2 text-sm text-slate-500">Placed {order.createdAt.toLocaleString()}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone={order.status === "PAID" ? "success" : "warning"}>{order.status}</Badge>
              <Badge tone={order.fulfillmentStatus === "FULFILLED" ? "success" : "neutral"}>
                {order.fulfillmentStatus}
              </Badge>
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
          <div className="space-y-3">
            <p className="eyebrow text-slate-400">Customer</p>
            <p className="text-lg font-bold">{order.customerName}</p>
            <div className="flex flex-wrap gap-2 text-sm">
              {order.customerPhone && (
                <>
                  <a
                    href={`tel:${order.customerPhone}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Phone size={14} className="text-indigo-600" />
                    {order.customerPhone}
                  </a>
                  {waPhone && (
                    <a
                      href={`https://wa.me/${waPhone}?text=${waMessage}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-medium text-emerald-800 hover:bg-emerald-100"
                    >
                      <MessageSquare size={14} className="text-emerald-600" />
                      WhatsApp
                    </a>
                  )}
                </>
              )}
              {order.customerEmail && (
                <a
                  href={`mailto:${order.customerEmail}?subject=${encodeURIComponent(`Order #${order.orderNumber} - ${vendor.name}`)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Mail size={14} className="text-indigo-600" />
                  Email
                </a>
              )}
            </div>
          </div>

          <div>
            <p className="eyebrow text-slate-400">Fulfillment</p>
            <p className="mt-3 text-lg font-bold">{order.fulfillmentType}</p>
            <p className="mt-2 text-sm text-slate-500">
              {order.deliveryAddress || "Customer will pick up at store location"}
            </p>
          </div>
        </div>

        <div className="border-y bg-slate-50 p-6 sm:p-8">
          <p className="eyebrow text-slate-400">Items</p>
          <div className="mt-4 space-y-4">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between">
                <div>
                  <p className="font-semibold">{item.productName}</p>
                  <p className="text-sm text-slate-500">Qty {item.quantity}</p>
                </div>
                <strong>{formatNaira(item.lineTotalKobo)}</strong>
              </div>
            ))}
          </div>
          <div className="mt-6 flex justify-between border-t pt-4 text-xl font-bold">
            <span>Total</span>
            <span>{formatNaira(order.totalKobo)}</span>
          </div>
        </div>

        <div className="space-y-4 p-6 sm:p-8">
          {invoice && <InvoiceShare key={`${invoice.id}-${invoice.status}-${payable}`} invoice={{
            number: invoice.invoiceNumber,
            orderNumber: order.orderNumber,
            vendor: vendor.name,
            customer: order.customerName,
            issued: displayDate.format(invoice.createdAt),
            due: displayDate.format(invoice.dueAt),
            status: invoice.status === "PAID" ? "Paid" : payable ? "Payment due" : "Closed",
            items: order.items.map(({ productName, quantity, unitPriceKobo, lineTotalKobo }) => ({
              productName, quantity, unitPriceKobo, lineTotalKobo,
            })),
            subtotal: order.subtotalKobo,
            delivery: order.deliveryFeeKobo,
            total: invoice.amountKobo,
            paymentUrl: payable ? `${getAppUrl()}/invoice/${invoice.publicToken}` : null,
            payableUntil: Math.min(invoice.dueAt.getTime(), order.reservationExpiresAt?.getTime() ?? Infinity),
            bank: payable && vendor.bankName && vendor.accountName && vendor.accountNumber
              ? { name: vendor.bankName, accountName: vendor.accountName, accountNumber: vendor.accountNumber }
              : null,
          }} />}
          <FulfillButton orderId={order.id} fulfilled={order.fulfillmentStatus === "FULFILLED"} />

          <div className="flex flex-wrap gap-2 pt-2">
            <Button href={`/order/${order.publicToken}`} tone="ghost" size="sm">
              <ExternalLink size={14} />
              Customer view
            </Button>
            {order.status === "PAID" && (
              <Button href={`/receipt/${order.publicToken}`} tone="ghost" size="sm">
                <ReceiptText size={14} />
                View receipt
              </Button>
            )}
          </div>

          <p className="flex items-center justify-center gap-2 text-xs text-slate-400">
            <ReceiptText size={14} />
            {order.payments[0]?.providerReference || "Awaiting payment"}
          </p>
        </div>
      </div>
    </div>
  );
}

