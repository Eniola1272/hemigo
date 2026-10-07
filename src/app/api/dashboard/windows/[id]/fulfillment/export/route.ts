import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";

const sanitizeCsv = (value: unknown) => {
  let str = String(value ?? "");
  if (/^[=\+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
};

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  const window = await db.sellingWindow.findFirst({
    where: { id, vendorId: vendor.id },
    include: {
      orders: {
        where: { status: "PAID" },
        include: { items: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!window) return new Response("Not found", { status: 404 });

  const totals = new Map<string, number>();
  for (const order of window.orders) {
    for (const item of order.items) {
      totals.set(item.productName, (totals.get(item.productName) || 0) + item.quantity);
    }
  }

  const lines: string[] = [];

  // Section 1: Preparation Totals
  lines.push(["ITEM PREPARATION TOTALS", ""].map(sanitizeCsv).join(","));
  lines.push(["Product", "Total Quantity Needed"].map(sanitizeCsv).join(","));
  for (const [name, qty] of totals) {
    lines.push([name, qty].map(sanitizeCsv).join(","));
  }

  lines.push(""); // empty separator

  // Section 2: Order Packing & Delivery List
  lines.push(["ORDER PACKING & DISPATCH LIST", "", "", "", "", "", ""].map(sanitizeCsv).join(","));
  lines.push(
    [
      "Order #",
      "Customer Name",
      "Phone",
      "Email",
      "Fulfillment Type",
      "Delivery Address",
      "Items Ordered",
      "Amount (₦)",
    ]
      .map(sanitizeCsv)
      .join(",")
  );

  for (const order of window.orders) {
    lines.push(
      [
        order.orderNumber,
        order.customerName,
        order.customerPhone || "",
        order.customerEmail || "",
        order.fulfillmentType,
        order.deliveryAddress || "Pickup at store",
        order.items.map((i) => `${i.productName} (x${i.quantity})`).join("; "),
        (order.totalKobo / 100).toFixed(2),
      ]
        .map(sanitizeCsv)
        .join(",")
    );
  }

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${window.slug}-fulfillment.csv"`,
    },
  });
}

