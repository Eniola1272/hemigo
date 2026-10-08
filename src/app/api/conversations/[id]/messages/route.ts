import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { sendNewMessageNotificationEmail } from "@/lib/email";

async function canAccess(userId: string, id: string) {
  return db.conversation.findFirst({
    where: {
      id,
      OR: [
        { participants: { some: { userId } } },
        { vendor: { members: { some: { userId } } } },
      ],
    },
    select: { id: true },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  const { id } = await params;
  if (!(await canAccess(user.id, id))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const parsed = z
    .object({ body: z.string().trim().min(1).max(4000) })
    .safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Write a message first." }, { status: 400 });
  }

  const message = await db.$transaction(async (tx) => {
    const created = await tx.message.create({
      data: { conversationId: id, senderId: user.id, body: parsed.data.body },
      include: { sender: { select: { id: true, name: true, email: true, avatarUrl: true, googleAvatarUrl: true } } },
    });
    await tx.conversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
    await tx.conversationParticipant.updateMany({
      where: { conversationId: id, userId: user.id },
      data: { lastReadAt: new Date() },
    });
    return created;
  });

  const conversation = await db.conversation.findUnique({
    where: { id },
    include: {
      vendor: {
        select: {
          id: true,
          name: true,
          ownerId: true,
          contactEmail: true,
          owner: { select: { email: true, name: true } },
          members: { select: { userId: true } },
        },
      },
      participants: {
        include: {
          user: { select: { id: true, email: true, name: true } },
        },
      },
      order: { select: { customerEmail: true, customerName: true } },
      invoice: {
        include: {
          order: { select: { customerEmail: true, customerName: true } },
        },
      },
    },
  });

  if (conversation) {
    const isSenderVendor =
      conversation.vendor.ownerId === user.id ||
      conversation.vendor.members.some((m) => m.userId === user.id);
    const senderDisplayName = isSenderVendor
      ? conversation.vendor.name
      : user.name || user.email;

    if (isSenderVendor) {
      const recipients: Array<{ email: string; name?: string | null }> = [];
      for (const p of conversation.participants) {
        if (
          p.userId !== user.id &&
          p.userId !== conversation.vendor.ownerId &&
          !conversation.vendor.members.some((m) => m.userId === p.userId)
        ) {
          recipients.push({ email: p.user.email, name: p.user.name });
        }
      }
      if (
        conversation.order?.customerEmail &&
        !recipients.some((r) => r.email === conversation.order!.customerEmail)
      ) {
        recipients.push({
          email: conversation.order.customerEmail,
          name: conversation.order.customerName,
        });
      } else if (
        conversation.invoice?.order?.customerEmail &&
        !recipients.some((r) => r.email === conversation.invoice!.order!.customerEmail)
      ) {
        recipients.push({
          email: conversation.invoice.order.customerEmail,
          name: conversation.invoice.order.customerName,
        });
      }

      for (const recipient of recipients) {
        if (recipient.email) {
          sendNewMessageNotificationEmail({
            recipientEmail: recipient.email,
            recipientName: recipient.name,
            senderName: senderDisplayName,
            conversationSubject: conversation.subject,
            messageBody: parsed.data.body,
            conversationId: conversation.id,
          }).catch(console.warn);
        }
      }
    } else {
      const targetEmail =
        conversation.vendor.contactEmail || conversation.vendor.owner.email;
      if (targetEmail) {
        sendNewMessageNotificationEmail({
          recipientEmail: targetEmail,
          recipientName: conversation.vendor.name,
          senderName: senderDisplayName,
          conversationSubject: conversation.subject,
          messageBody: parsed.data.body,
          conversationId: conversation.id,
        }).catch(console.warn);
      }
    }
  }

  return NextResponse.json({ message }, { status: 201 });
}

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  const { id } = await params;
  if (!(await canAccess(user.id, id))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  const messages = await db.message.findMany({
    where: { conversationId: id },
    include: { sender: { select: { id: true, name: true, email: true, avatarUrl: true, googleAvatarUrl: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ messages });
}

export async function PATCH(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  const { id } = await params;
  if (!(await canAccess(user.id, id))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  await db.conversationParticipant.updateMany({
    where: { conversationId: id, userId: user.id },
    data: { lastReadAt: new Date() },
  });
  return NextResponse.json({ success: true });
}
