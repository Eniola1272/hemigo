import { NextResponse } from "next/server";
import { z } from "zod";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { sendCopywritingRequestNotificationEmails } from "@/lib/email";

const schema = z.object({
  windowId: z.string().optional(),
  audience: z.string().trim().min(2).max(500),
  tone: z.string().trim().min(2).max(80),
  notes: z.string().trim().max(2000).optional(),
});

export async function POST(request: Request) {
  const { vendor, user } = await requireVendor();
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Complete the request brief." },
      { status: 400 }
    );
  }

  let windowName: string | null = null;
  if (parsed.data.windowId) {
    const window = await db.sellingWindow.findFirst({
      where: { id: parsed.data.windowId, vendorId: vendor.id },
      select: { id: true, name: true },
    });
    if (!window) return NextResponse.json({ error: "Hemigo not found." }, { status: 404 });
    windowName = window.name;
  }

  const previous = await db.copywritingRequest.count({
    where: { vendorId: vendor.id },
  });
  const isFree = previous === 0;

  const requestRecord = await db.copywritingRequest.create({
    data: {
      vendorId: vendor.id,
      windowId: parsed.data.windowId,
      audience: parsed.data.audience,
      tone: parsed.data.tone,
      notes: parsed.data.notes || null,
      isFree,
    },
  });

  const vendorEmail = vendor.contactEmail || user.email;
  sendCopywritingRequestNotificationEmails({
    vendorName: vendor.name,
    vendorEmail,
    audience: parsed.data.audience,
    tone: parsed.data.tone,
    notes: parsed.data.notes,
    windowName,
    isFree,
  }).catch(console.warn);

  return NextResponse.json({ request: requestRecord }, { status: 201 });
}

