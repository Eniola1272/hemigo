import { NextResponse } from "next/server";
import { requireVendor } from "@/lib/auth/session";
import { verifyPendingSubscriptionPayment } from "@/lib/services/subscriptions";

export async function POST() {
  const { vendor } = await requireVendor();
  try {
    return NextResponse.json(await verifyPendingSubscriptionPayment(vendor.id));
  } catch (error) {
    console.error("Could not verify pending subscription payment", error);
    return NextResponse.json({ error: "Could not confirm payment. If you were debited, contact support with your reference." }, { status: 502 });
  }
}
