import { NextResponse } from "next/server";
import { z } from "zod";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";
const schema = z
  .object({
    name: z.string().trim().min(2),
    category: z.string().trim().min(2),
    phone: z.string().trim().min(10),
    whatsapp: z.string().trim().optional(),
    contactEmail: z.string().trim().email("Enter a valid contact email.").optional().or(z.literal("")),
    location: z.string().trim().optional(),
    publicLocation: z.string().trim().optional(),
    fulfillmentInstructions: z.string().trim().optional(),
    locationVisibility: z.enum(["PUBLIC", "GENERAL_AREA", "AFTER_PAYMENT"]),
    deliveryEnabled: z.boolean(),
    pickupEnabled: z.boolean(),
    deliveryFeeNaira: z.coerce.number().min(0),
  })
  .refine((value) => value.deliveryEnabled || value.pickupEnabled, {
    message: "Enable delivery, pickup, or both.",
  });

export async function PATCH(request: Request) {
  const { vendor } = await requireVendor();
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const { deliveryFeeNaira, ...data } = parsed.data;
  const updated = await db.vendorProfile.update({
    where: { id: vendor.id },
    data: {
      ...data,
      contactEmail: data.contactEmail?.trim() || null,
      whatsapp: data.whatsapp || null,
      location: data.location || null,
      publicLocation: data.publicLocation || null,
      fulfillmentInstructions: data.fulfillmentInstructions || null,
      deliveryFeeKobo: Math.round(deliveryFeeNaira * 100),
    },
  });

  return NextResponse.json({ vendor: updated });
}

