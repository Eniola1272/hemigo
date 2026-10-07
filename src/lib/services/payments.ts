import { db } from "@/lib/db";
import { sendOrderReceiptEmail, sendVendorOrderNotificationEmail } from "@/lib/email";
import { randomBytes } from "node:crypto";
import { reserveInventoryBeforePayment } from "@/lib/services/inventory";
import { getAppUrl } from "@/lib/url";

type PaystackInit = { authorization_url: string; access_code: string; reference: string };

export async function notifyOrderPaid(orderId: string) {
  try {
    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        vendor: { include: { owner: true } },
        items: true,
      },
    });
    if (!order) return;

    if (order.customerEmail) {
      await sendOrderReceiptEmail({
        customerEmail: order.customerEmail,
        orderNumber: order.orderNumber,
        publicToken: order.publicToken,
        vendorName: order.vendor.name,
      }).catch((e) => console.error("Receipt email error:", e));
    }

    const vendorEmail = order.vendor.contactEmail || order.vendor.owner?.email;
    if (vendorEmail) {
      await sendVendorOrderNotificationEmail({
        orderNumber: order.orderNumber,
        totalKobo: order.totalKobo,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        fulfillmentType: order.fulfillmentType,
        vendorEmail,
        vendorName: order.vendor.name,
        itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
        orderId: order.id,
      }).catch((e) => console.error("Vendor order email error:", e));
    }
  } catch (error) {
    console.error("Order notification dispatch error:", error);
  }
}

export async function initializePaystackPayment(orderId: string) {
  await reserveInventoryBeforePayment(orderId);
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const useLocalMock =
    process.env.NODE_ENV !== "production" &&
    (process.env.PAYSTACK_MOCK_MODE === "true" || !secret);
  const order = await db.order.findUnique({ where: { id: orderId }, include: { vendor: true } });
  if (!order || order.status !== "RESERVED" || !order.customerEmail || order.reservationExpiresAt && order.reservationExpiresAt <= new Date()) throw new Error("This order can no longer be paid.");
  const reference = `pay_${order.orderNumber}_${Date.now()}`;
  if (useLocalMock) {
    await db.payment.create({ data: { orderId: order.id, provider: "local-mock", providerReference: reference, amountKobo: order.totalKobo } });
    const paidOrder = await finalizeSuccessfulPayment(reference, { localMock: true }, order.totalKobo);
    await notifyOrderPaid(paidOrder.id);
    return { authorization_url: `/order/${order.publicToken}/success`, access_code: "local", reference };
  }
  const response = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ email: order.customerEmail, amount: order.totalKobo, reference, subaccount: order.vendor.paystackSubaccountCode || undefined, callback_url: `${getAppUrl()}/order/${order.publicToken}/success`, metadata: { orderId: order.id, publicToken: order.publicToken } }) });
  const result = await response.json() as { status: boolean; message: string; data: PaystackInit };
  if (!response.ok || !result.status) throw new Error(result.message || "Could not start payment.");
  await db.payment.create({ data: { orderId: order.id, providerReference: reference, amountKobo: order.totalKobo } });
  return result.data;
}

export async function finalizeSuccessfulPayment(reference: string, payload: object, reportedAmountKobo: number) {
  return db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { providerReference: reference }, include: { order: { include: { items: { include: { windowProduct: { include: { product: true } } } } } } } });
    if (!payment) throw new Error("Payment reference not found.");
    if (payment.amountKobo !== reportedAmountKobo || payment.order.totalKobo !== reportedAmountKobo) throw new Error("Payment amount does not match the order total.");
    await tx.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "SUCCESS", processedAt: new Date(), rawPayload: payload } });
    const claimedOrder = await tx.order.updateMany({
      where: { id: payment.order.id, status: "RESERVED" },
      data: { status: "PAID", paidAt: new Date(), reservationExpiresAt: null },
    });
    if (!claimedOrder.count) {
      return tx.order.findUniqueOrThrow({ where: { id: payment.order.id } });
    }
    await tx.invoice.updateMany({where:{orderId:payment.order.id,status:"UNPAID"},data:{status:"PAID",paidAt:new Date()}});
    const configuredFee = Number(process.env.PLATFORM_FEE_PERCENT ?? "4");
    const platformFeePercent = Number.isFinite(configuredFee)
      ? Math.min(100, Math.max(0, configuredFee))
      : 4;
    const platformFeeKobo = Math.round(reportedAmountKobo * platformFeePercent / 100);
    const isLocalMock = payment.provider === "local-mock";
    await tx.settlement.upsert({
      where: { providerReference: reference },
      create: {
        vendorId: payment.order.vendorId,
        providerReference: reference,
        grossKobo: reportedAmountKobo,
        platformFeeKobo,
        netKobo: reportedAmountKobo - platformFeeKobo,
        status: isLocalMock ? "PAID" : "PROCESSING",
        settledAt: isLocalMock ? new Date() : null,
      },
      update: {},
    });
    for (const item of payment.order.items) await tx.windowProduct.update({ where: { id: item.windowProductId }, data: { reservedQty: { decrement: item.quantity }, soldQty: { increment: item.quantity } } });
    for(const item of payment.order.items){if(item.windowProduct.product.type!=="TICKET")continue;await tx.ticket.createMany({data:Array.from({length:item.quantity},(_,index)=>({orderItemId:item.id,ticketNumber:`HG-${Date.now().toString().slice(-6)}-${index+1}-${randomBytes(2).toString("hex").toUpperCase()}`,publicToken:randomBytes(24).toString("base64url")}))})}
    return tx.order.findUniqueOrThrow({ where: { id: payment.order.id } });
  });
}
