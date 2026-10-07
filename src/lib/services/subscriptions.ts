import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/url";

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

export async function initializeVendorSubscription(vendorId:string){const vendor=await db.vendorProfile.findUnique({where:{id:vendorId},include:{owner:true}});if(!vendor)throw new Error("Vendor not found.");const subscription=await ensureVendorSubscription(vendor.id,vendor.createdAt);if(subscription.status==="ACTIVE"&&subscription.currentPeriodEnd&&subscription.currentPeriodEnd>new Date())throw new Error("Your subscription is already active.");const reference=`sub_${vendor.id}_${Date.now()}`;const secret=process.env.PAYSTACK_SECRET_KEY;const useMock=process.env.NODE_ENV!=="production"&&(process.env.PAYSTACK_MOCK_MODE==="true"||!secret);if(useMock){await activateSubscriptionPayment(reference,vendor.id);return{authorization_url:"/dashboard/billing?activated=true",reference}}if(!secret)throw new Error("Paystack is not configured.");const plan=process.env.PAYSTACK_VENDOR_PLAN_CODE;const response=await fetch("https://api.paystack.co/transaction/initialize",{method:"POST",headers:{Authorization:`Bearer ${secret}`,"Content-Type":"application/json"},body:JSON.stringify({email:vendor.owner.email,amount:subscription.amountKobo,reference,plan:plan||undefined,callback_url:`${getAppUrl()}/dashboard/billing?reference=${reference}`,metadata:{type:"vendor_subscription",vendorId:vendor.id}})});const result=await response.json() as {status:boolean;message:string;data:{authorization_url:string;reference:string}};if(!response.ok||!result.status)throw new Error(result.message||"Could not start subscription payment.");await db.vendorSubscription.update({where:{vendorId:vendor.id},data:{pendingReference:reference}});return result.data}
export async function activateSubscriptionPayment(reference:string,vendorId?:string,provider?:{subscription_code?:string;email_token?:string}){let current=vendorId?await ensureVendorSubscription(vendorId):null;if(!current&&provider?.subscription_code)current=await db.vendorSubscription.findUnique({where:{providerSubscriptionCode:provider.subscription_code}});if(!current)current=await db.vendorSubscription.findUnique({where:{pendingReference:reference}});if(!current)return null;const now=new Date();const start=current.currentPeriodEnd&&current.currentPeriodEnd>now?current.currentPeriodEnd:now;return db.vendorSubscription.update({where:{id:current.id},data:{status:"ACTIVE",currentPeriodEnd:new Date(start.getTime()+MONTH_MS),pendingReference:null,providerSubscriptionCode:provider?.subscription_code||current.providerSubscriptionCode,providerEmailToken:provider?.email_token||current.providerEmailToken}})}
export async function linkProviderSubscription(email:string,provider:{subscription_code:string;email_token?:string}){const vendor=await db.vendorProfile.findFirst({where:{owner:{email:email.toLowerCase()}},select:{id:true}});if(!vendor)return null;await ensureVendorSubscription(vendor.id);return db.vendorSubscription.update({where:{vendorId:vendor.id},data:{status:"ACTIVE",providerSubscriptionCode:provider.subscription_code,providerEmailToken:provider.email_token}})}
export async function updateSubscriptionStatus(providerSubscriptionCode:string,status:"PAST_DUE"|"CANCELLED"){return db.vendorSubscription.updateMany({where:{providerSubscriptionCode},data:{status}})}
