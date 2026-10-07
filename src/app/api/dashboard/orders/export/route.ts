import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";

const sanitizeCsv = (value: unknown) => {
  let str = String(value ?? "");
  if (/^[=\+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
};

export async function GET() {
  const { vendor } = await requireVendor();
  const orders = await db.order.findMany({
    where: { vendorId: vendor.id },
    include: { window: true, items: true },
    orderBy: { createdAt: "desc" },
  });

  const headers = [
    "Order #",
    "Customer Name",
    "Customer Email",
    "Customer Phone",
    "Selling Window",
    "Items Ordered",
    "Total (₦)",
    "Total (Kobo)",
    "Payment Status",
    "Fulfillment Status",
    "Fulfillment Type",
    "Delivery Address",
    "Created At",
  ];

  const rows = [
    headers,
    ...orders.map((order) => [
      order.orderNumber,
      order.customerName,
      order.customerEmail || "",
      order.customerPhone || "",
      order.window.name,
      order.items.map((i) => `${i.productName} (x${i.quantity})`).join("; "),
      (order.totalKobo / 100).toFixed(2),
      order.totalKobo,
      order.status,
      order.fulfillmentStatus,
      order.fulfillmentType,
      order.deliveryAddress || "",
      order.createdAt.toISOString(),
    ]),
  ];

  const csvContent = rows.map((row) => row.map(sanitizeCsv).join(",")).join("\n");

  return new Response(csvContent, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${vendor.slug}-orders.csv"`,
    },
  });
}

