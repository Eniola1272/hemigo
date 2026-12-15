import assert from "node:assert/strict";
import test from "node:test";
import { db } from "../src/lib/db";
import { verifyPendingSubscriptionPayment } from "../src/lib/services/subscriptions";

test("billing recovers only the vendor's verified pending payment and credits it once", async (t) => {
  const previousKey = process.env.PAYSTACK_SECRET_KEY;
  process.env.PAYSTACK_SECRET_KEY = "test-placeholder";
  t.after(() => {
    if (previousKey === undefined) delete process.env.PAYSTACK_SECRET_KEY;
    else process.env.PAYSTACK_SECRET_KEY = previousKey;
  });
  const reference = "sub_existing_reference";
  const subscription = {
    id: "subscription", vendorId: "vendor", status: "PAST_DUE", amountKobo: 100000,
    pendingReference: reference as string | null, currentPeriodEnd: null as Date | null,
    trialEndsAt: new Date(0),
  };
  const delegate = db.vendorSubscription;
  const original = { findUnique: delegate.findUnique, upsert: delegate.upsert, updateMany: delegate.updateMany };
  t.after(() => { Object.assign(delegate, original); });
  const findUnique = async ({ where }: { where: { vendorId?: string; pendingReference?: string } }) => {
    if (where.vendorId === subscription.vendorId || where.pendingReference === subscription.pendingReference) return { ...subscription };
    return null;
  };
  const update = t.mock.fn(async ({ where, data }: { where: { pendingReference: string }; data: object }) => {
    if (where.pendingReference !== subscription.pendingReference) return { count: 0 };
    Object.assign(subscription, data);
    return { count: 1 };
  });
  Object.assign(delegate, { findUnique, upsert: async () => ({ ...subscription }), updateMany: update });
  let amount = 99999;
  let status = "success";
  t.mock.method(globalThis, "fetch", async (url: RequestInfo | URL) => {
    assert.equal(url, `https://api.paystack.co/transaction/verify/${reference}`);
    return Response.json({ status: true, data: { reference, amount, currency: "NGN", status } });
  });
  await assert.rejects(verifyPendingSubscriptionPayment("vendor"), /could not be matched/);
  amount = 100000;
  status = "pending";
  assert.deepEqual(await verifyPendingSubscriptionPayment("vendor"), { status: "pending" });
  assert.equal(update.mock.callCount(), 0);
  status = "success";
  assert.deepEqual(await verifyPendingSubscriptionPayment("vendor"), { status: "active" });
  assert.deepEqual(await verifyPendingSubscriptionPayment("vendor"), { status: "unchanged" });
  assert.equal(update.mock.callCount(), 1);
  assert.equal(subscription.pendingReference, null);
});
