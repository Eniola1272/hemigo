import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/url";
import { randomUUID } from "node:crypto";

const MONTH_MS=30*24*60*60_000;
export async function ensureVendorSubscription(vendorId:string,createdAt=new Date()){return db.vendorSubscription.upsert({where:{vendorId},update:{},create:{vendorId,status:"TRIALING",amountKobo:100000,trialEndsAt:new Date(createdAt.getTime()+MONTH_MS)}})}

export async function getVendorSubscriptionStatus(vendorId: string, createdAt = new Date()) {
  const subscription = await ensureVendorSubscription(vendorId, createdAt);
  const now = new Date();
  const isActive =
    (subscription.status === "ACTIVE" && Boolean(subscription.currentPeriodEnd && subscription.currentPeriodEnd > now)) ||
    (subscription.status === "TRIALING" && subscription.trialEndsAt > now);

  return {
    subscription,
    isActive,
    isPastDue: !isActive,
    trialDaysRemaining: Math.max(0, Math.ceil((subscription.trialEndsAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))),
  };
}

export async function initializeVendorSubscription(vendorId: string) {
  const vendor = await db.vendorProfile.findUnique({ where: { id: vendorId }, include: { owner: true } });
  if (!vendor) throw new Error("Vendor not found.");
  const subscription = await ensureVendorSubscription(vendor.id, vendor.createdAt);
  if (subscription.status === "ACTIVE" && subscription.currentPeriodEnd && subscription.currentPeriodEnd > new Date()) {
    throw new Error("Your subscription is already active.");
  }
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const mock = process.env.NODE_ENV !== "production" && (process.env.PAYSTACK_MOCK_MODE === "true" || !secret);
  const reference = `sub-${randomUUID()}`;
  const callback = new URL("/dashboard/billing", process.env.PAYSTACK_BILLING_CALLBACK_ORIGIN || getAppUrl());
  if (!mock && (!secret || !process.env.PAYSTACK_VENDOR_PLAN_CODE || (process.env.NODE_ENV === "production" && callback.protocol !== "https:"))) {
    throw new Error("Subscription checkout is unavailable. Please contact support.");
  }
  const claim = await db.vendorSubscription.updateMany({
    where: { id: subscription.id, pendingReference: null, updatedAt: subscription.updatedAt },
    data: { pendingReference: reference },
  });
  if (!claim.count) throw new Error("A checkout is already pending. Refresh Billing and check payment.");
  if (mock) {
    await applyPendingSubscriptionPayment(reference, subscription.amountKobo, "NGN", vendor.id);
    return { authorization_url: "/dashboard/billing?activated=true", reference };
  }
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: vendor.owner.email, amount: subscription.amountKobo, currency: "NGN", reference,
      plan: process.env.PAYSTACK_VENDOR_PLAN_CODE, callback_url: callback.href,
      metadata: { type: "vendor_subscription", vendorId: vendor.id },
    }),
  });
  const result = await response.json() as { status: boolean; data?: { authorization_url: string; reference: string } };
  if (!response.ok || !result.status || result.data?.reference !== reference) {
    // An ambiguous provider response may already have initialized checkout.
    if (response.status === 400 && result.status === false) {
      await db.vendorSubscription.updateMany({ where: { vendorId, pendingReference: reference }, data: { pendingReference: null } });
    }
    throw new Error("Could not start subscription checkout. Refresh Billing to check for a pending payment.");
  }
  return result.data;
}

export async function applyPendingSubscriptionPayment(reference: string, amount: number, currency: string, vendorId?: string) {
  if (currency !== "NGN") return false;
  const subscription = await db.vendorSubscription.findUnique({ where: { pendingReference: reference } });
  if (!subscription || subscription.amountKobo !== amount || (vendorId && subscription.vendorId !== vendorId)) return false;
  const start = Math.max(Date.now(), subscription.currentPeriodEnd?.getTime() ?? 0);
  const updated = await db.vendorSubscription.updateMany({
    where: { id: subscription.id, pendingReference: reference },
    data: { status: "ACTIVE", currentPeriodEnd: new Date(start + MONTH_MS), pendingReference: null },
  });
  return updated.count === 1;
}

export async function verifyPendingSubscriptionPayment(vendorId: string) {
  const subscription = await db.vendorSubscription.findUnique({ where: { vendorId } });
  const reference = subscription?.pendingReference;
  if (!reference) return { status: "unchanged" };
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("Payment verification is unavailable. Please contact support.");
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` }, cache: "no-store", signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Paystack could not verify this payment yet. Please contact support if you were debited.");
  const { status, data } = await response.json();
  if (status !== true || data?.reference !== reference || data.amount !== subscription.amountKobo || data.currency !== "NGN") {
    throw new Error("The payment details could not be matched. Please contact support with your reference.");
  }
  if (data.status === "success") {
    await applyPendingSubscriptionPayment(reference, data.amount, data.currency, vendorId);
    const current = await getVendorSubscriptionStatus(vendorId);
    return { status: current.subscription.status === "ACTIVE" && current.isActive ? "active" : "unchanged" };
  }
  if (data.status === "failed") {
    await db.vendorSubscription.updateMany({ where: { vendorId, pendingReference: reference }, data: { pendingReference: null } });
    return { status: "failed" };
  }
  return { status: "pending" };
}

export async function renewSubscriptionPayment(code: string, amount: number, currency: string) {
  if (currency !== "NGN") return false;
  const current = await db.vendorSubscription.findUnique({ where: { providerSubscriptionCode: code } });
  if (!current || current.amountKobo !== amount) return false;
  const start = Math.max(Date.now(), current.currentPeriodEnd?.getTime() ?? 0);
  await db.vendorSubscription.update({ where: { id: current.id }, data: { status: "ACTIVE", currentPeriodEnd: new Date(start + MONTH_MS) } });
  return true;
}

export async function linkProviderSubscription(email: string, provider: { subscription_code: string; email_token?: string }) {
  const vendor = await db.vendorProfile.findFirst({ where: { owner: { email: email.toLowerCase() } }, select: { id: true } });
  if (!vendor) return null;
  await ensureVendorSubscription(vendor.id);
  return db.vendorSubscription.update({
    where: { vendorId: vendor.id },
    data: { providerSubscriptionCode: provider.subscription_code, providerEmailToken: provider.email_token },
  });
}
export async function updateSubscriptionStatus(providerSubscriptionCode:string,status:"PAST_DUE"|"CANCELLED"){return db.vendorSubscription.updateMany({where:{providerSubscriptionCode},data:{status}})}
