import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireVendor } from "@/lib/auth/session";
import { sendOrderFulfillmentEmail } from "@/lib/email";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  const body = await request.json();

  const order = await db.order.findFirst({
    where: { id, vendorId: vendor.id },
    include: { vendor: true },
  });

  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (body.action !== "fulfill") return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  if (order.status !== "PAID") return NextResponse.json({ error: "Only paid orders can be fulfilled." }, { status: 409 });

  const updated = await db.order.update({
    where: { id },
    data: { fulfillmentStatus: "FULFILLED", fulfilledAt: new Date() },
  });

  if (order.customerEmail) {
    const isPickup = order.fulfillmentType?.toLowerCase() === "pickup";
    const instructionsOrAddress = isPickup
      ? order.vendor.fulfillmentInstructions || order.vendor.location || "Contact vendor for pickup details."
      : order.deliveryAddress;

    try {
      await sendOrderFulfillmentEmail({
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        publicToken: order.publicToken,
        fulfillmentType: order.fulfillmentType,
        vendorName: order.vendor.name,
        instructionsOrAddress,
      });
    } catch (emailError) {
      console.warn("Fulfillment notification email failed:", emailError);
    }
  }

  return NextResponse.json({ order: updated });
}

