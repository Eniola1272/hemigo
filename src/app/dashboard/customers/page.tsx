import { CustomerDirectory, CustomerSummary } from "@/components/dashboard/customer-directory";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";

export default async function CustomersPage() {
  const { vendor } = await requireVendor();
  const orders = await db.order.findMany({
    where: { vendorId: vendor.id, status: "PAID" },
    select: {
      customerName: true,
      customerPhone: true,
      customerEmail: true,
      totalKobo: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const map = new Map<string, CustomerSummary>();
  for (const order of orders) {
    const key = order.customerPhone;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        name: order.customerName,
        phone: order.customerPhone,
        email: order.customerEmail ?? null,
        ordersCount: 1,
        totalSpentKobo: order.totalKobo,
        lastOrderAt: order.createdAt.toISOString(),
      });
    } else {
      existing.ordersCount++;
      existing.totalSpentKobo += order.totalKobo;
      if (!existing.email && order.customerEmail) {
        existing.email = order.customerEmail;
      }
    }
  }

  const customers = Array.from(map.values()).sort(
    (a, b) => b.totalSpentKobo - a.totalSpentKobo
  );

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Customers</h1>
        <p className="mt-1 text-slate-500">
          Manage your customer directory, analyze repeat purchase loyalty, and reach out via WhatsApp, phone, or email.
        </p>
      </div>

      <CustomerDirectory customers={customers} vendorName={vendor.name} />
    </div>
  );
}

