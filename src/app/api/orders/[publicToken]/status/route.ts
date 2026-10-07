import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { finalizeSuccessfulPayment, notifyOrderPaid } from "@/lib/services/payments";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ publicToken: string }> }
) {
  const { publicToken } = await params;
  if (!publicToken) {
    return NextResponse.json({ error: "Missing order token" }, { status: 400 });
  }

  const order = await db.order.findUnique({
    where: { publicToken },
    select: {
      id: true,
      status: true,
      orderNumber: true,
      totalKobo: true,
      publicToken: true,
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.status === "PAID") {
    return NextResponse.json({
      status: "PAID",
      isPaid: true,
      orderNumber: order.orderNumber,
    });
  }

  // If order is still pending, attempt immediate reconciliation with Paystack
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (secret) {
    try {
      const pendingPayment = await db.payment.findFirst({
        where: { orderId: order.id, status: "PENDING", provider: "paystack" },
        orderBy: { createdAt: "desc" },
      });

      if (pendingPayment) {
        const verifyRes = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(pendingPayment.providerReference)}`,
          { headers: { Authorization: `Bearer ${secret}` } }
        );

        if (verifyRes.ok) {
          const body = (await verifyRes.json()) as {
            status: boolean;
            data?: { status: string; amount: number };
          };

          if (body.status && body.data?.status === "success" && typeof body.data.amount === "number") {
            await finalizeSuccessfulPayment(pendingPayment.providerReference, body, body.data.amount);
            await notifyOrderPaid(order.id);
            return NextResponse.json({
              status: "PAID",
              isPaid: true,
              orderNumber: order.orderNumber,
            });
          }
        }
      }
    } catch (verifyError) {
      console.warn("Paystack fast-verification check failed:", verifyError);
    }
  }

  return NextResponse.json({
    status: order.status,
    isPaid: false,
    orderNumber: order.orderNumber,
  });
}
