import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { sendNewMessageNotificationEmail } from "@/lib/email";

const schema = z.object({
  vendorId: z.string().min(1),
  subject: z.string().trim().min(2).max(140),
  body: z.string().trim().min(1).max(4000),
  orderId: z.string().optional(),
  windowId: z.string().optional(),
  productId: z.string().optional(),
  invoiceId: z.string().optional(),
});

export async function POST(request: Request) {
  const user = await requireUser();
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your message." }, { status: 400 });
  }

  const vendor = await db.vendorProfile.findUnique({
    where: { id: parsed.data.vendorId },
    include: {
      owner: { select: { id: true, email: true, name: true } },
      members: { select: { userId: true } },
    },
  });
  if (!vendor) return NextResponse.json({ error: "Seller not found." }, { status: 404 });

  if (
    parsed.data.orderId &&
    !(await db.order.findFirst({
      where: {
        id: parsed.data.orderId,
        vendorId: vendor.id,
        OR: [{ customerUserId: user.id }, { vendor: { members: { some: { userId: user.id } } } }],
      },
      select: { id: true },
    }))
  ) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (
    parsed.data.windowId &&
    !(await db.sellingWindow.findFirst({
      where: { id: parsed.data.windowId, vendorId: vendor.id },
      select: { id: true },
    }))
  ) {
    return NextResponse.json({ error: "Hemigo not found." }, { status: 404 });
  }

  if (
    parsed.data.productId &&
    !(await db.product.findFirst({
      where: { id: parsed.data.productId, vendorId: vendor.id },
      select: { id: true },
    }))
  ) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  if (
    parsed.data.invoiceId &&
    !(await db.invoice.findFirst({
      where: {
        id: parsed.data.invoiceId,
        vendorId: vendor.id,
        OR: [{ customerUserId: user.id }, { vendor: { members: { some: { userId: user.id } } } }],
      },
      select: { id: true },
    }))
  ) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  const participantIds = Array.from(new Set([user.id, ...vendor.members.map((member) => member.userId)]));
  const conversation = await db.conversation.create({
    data: {
      vendorId: vendor.id,
      subject: parsed.data.subject,
      orderId: parsed.data.orderId,
      windowId: parsed.data.windowId,
      productId: parsed.data.productId,
      invoiceId: parsed.data.invoiceId,
      participants: {
        create: participantIds.map((userId) => ({
          userId,
          lastReadAt: userId === user.id ? new Date() : null,
        })),
      },
      messages: {
        create: {
          senderId: user.id,
          body: parsed.data.body,
        },
      },
    },
  });

  // Send email notification to recipient
  const isVendorSender = vendor.ownerId === user.id || vendor.members.some((m) => m.userId === user.id);
  if (!isVendorSender) {
    const targetEmail = vendor.contactEmail || vendor.owner.email;
    if (targetEmail) {
      sendNewMessageNotificationEmail({
        recipientEmail: targetEmail,
        recipientName: vendor.name,
        senderName: user.name || user.email,
        conversationSubject: parsed.data.subject,
        messageBody: parsed.data.body,
        conversationId: conversation.id,
      }).catch(console.warn);
    }
  } else {
    let customerEmail: string | null = null;
    let customerName: string | null = null;
    if (parsed.data.orderId) {
      const order = await db.order.findUnique({
        where: { id: parsed.data.orderId },
        select: { customerEmail: true, customerName: true },
      });
      customerEmail = order?.customerEmail ?? null;
      customerName = order?.customerName ?? null;
    } else if (parsed.data.invoiceId) {
      const invoice = await db.invoice.findUnique({
        where: { id: parsed.data.invoiceId },
        include: { order: { select: { customerEmail: true, customerName: true } } },
      });
      customerEmail = invoice?.order?.customerEmail ?? null;
      customerName = invoice?.order?.customerName ?? null;
    }
    if (customerEmail) {
      sendNewMessageNotificationEmail({
        recipientEmail: customerEmail,
        recipientName: customerName,
        senderName: vendor.name,
        conversationSubject: parsed.data.subject,
        messageBody: parsed.data.body,
        conversationId: conversation.id,
      }).catch(console.warn);
    }
  }

  return NextResponse.json({ conversationId: conversation.id }, { status: 201 });
}

