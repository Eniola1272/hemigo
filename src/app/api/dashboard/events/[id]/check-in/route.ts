import { NextResponse } from "next/server";
import { z } from "zod";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";
function tokenFromValue(value: string) {
  try {
    const url = new URL(value);
    return url.pathname.split("/").filter(Boolean).at(-1) || value;
  } catch {
    return value.trim();
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  const parsed = z.object({ value: z.string().min(1) }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Scan or enter a ticket." }, { status: 400 });

  const raw = parsed.data.value.trim();
  const token = tokenFromValue(raw);

  const ticket = await db.ticket.findFirst({
    where: {
      OR: [
        { publicToken: token },
        { ticketNumber: raw.toUpperCase() },
        { ticketNumber: token.toUpperCase() },
      ],
      orderItem: {
        windowProduct: { product: { event: { id, vendorId: vendor.id } } },
        order: { status: "PAID" },
      },
    },
    include: {
      orderItem: {
        include: {
          order: true,
          windowProduct: { include: { product: true } },
        },
      },
    },
  });

  if (!ticket) return NextResponse.json({ error: "This ticket is not valid for this event." }, { status: 404 });
  if (ticket.status === "CHECKED_IN") {
    return NextResponse.json(
      {
        error: "Already checked in.",
        ticket: {
          number: ticket.ticketNumber,
          name: ticket.orderItem.order.customerName,
          type: ticket.orderItem.productName,
          checkedInAt: ticket.checkedInAt,
        },
      },
      { status: 409 }
    );
  }
  if (ticket.status !== "VALID") return NextResponse.json({ error: "This ticket is no longer valid." }, { status: 409 });

  const updated = await db.ticket.update({
    where: { id: ticket.id },
    data: { status: "CHECKED_IN", checkedInAt: new Date() },
  });

  return NextResponse.json({
    ticket: {
      number: updated.ticketNumber,
      name: ticket.orderItem.order.customerName,
      type: ticket.orderItem.productName,
      checkedInAt: updated.checkedInAt,
    },
  });
}

