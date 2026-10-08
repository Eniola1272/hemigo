import { Navbar } from "@/components/marketing/navbar";
import { PurchasesTabs, PurchaseOrder, PurchaseTicket, PurchaseInvoice } from "@/components/commerce/purchases-tabs";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export default async function PurchasesPage() {
  const user = await requireUser();

  const [hasVendor, rawOrders, rawInvoices, rawTickets] = await Promise.all([
    db.vendorMember.findFirst({
      where: { userId: user.id },
      select: { id: true },
    }),
    db.order.findMany({
      where: {
        OR: [{ customerUserId: user.id }, { customerEmail: user.email }],
      },
      include: {
        vendor: { select: { name: true, slug: true } },
        window: { select: { name: true, slug: true } },
        invoice: { select: { id: true, publicToken: true, status: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.invoice.findMany({
      where: {
        OR: [{ customerUserId: user.id }, { order: { customerEmail: user.email } }],
      },
      include: {
        vendor: { select: { name: true, slug: true } },
        order: { select: { orderNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.ticket.findMany({
      where: {
        OR: [
          { orderItem: { order: { customerUserId: user.id } } },
          { orderItem: { order: { customerEmail: user.email } } },
        ],
      },
      include: {
        orderItem: {
          include: {
            order: {
              include: {
                vendor: { select: { name: true } },
              },
            },
            windowProduct: {
              include: {
                product: {
                  include: {
                    event: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const orders: PurchaseOrder[] = rawOrders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    publicToken: o.publicToken,
    totalKobo: o.totalKobo,
    status: o.status,
    fulfillmentStatus: o.fulfillmentStatus,
    fulfillmentType: o.fulfillmentType,
    createdAt: o.createdAt.toISOString(),
    itemCount: o._count.items,
    vendor: o.vendor,
    window: o.window,
    invoice: o.invoice,
  }));

  const tickets: PurchaseTicket[] = rawTickets
    .filter((t) => t.orderItem.windowProduct.product.event !== null)
    .map((t) => {
      const event = t.orderItem.windowProduct.product.event!;
      return {
        id: t.id,
        ticketNumber: t.ticketNumber,
        publicToken: t.publicToken,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
        productName: t.orderItem.productName,
        vendorName: t.orderItem.order.vendor.name,
        event: {
          name: event.name,
          venue: event.venue,
          startsAt: event.startsAt.toISOString(),
        },
      };
    });

  const invoices: PurchaseInvoice[] = rawInvoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    publicToken: inv.publicToken,
    amountKobo: inv.amountKobo,
    status: inv.status,
    dueAt: inv.dueAt.toISOString(),
    paidAt: inv.paidAt?.toISOString() ?? null,
    vendor: inv.vendor,
    orderNumber: inv.order.orderNumber,
  }));

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar user={{ name: user.name || user.email, avatarUrl: user.avatarUrl || user.googleAvatarUrl, hasVendor: Boolean(hasVendor) }} />
      <section className="container-shell py-12">
        <p className="eyebrow text-indigo-700">Account portal</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950">My purchases</h1>
        <p className="mt-2 text-slate-600">
          Manage your orders, event passes, receipts, and invoices in one secure place.
        </p>

        <PurchasesTabs orders={orders} tickets={tickets} invoices={invoices} />
      </section>
    </main>
  );
}
