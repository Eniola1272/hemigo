import { getAppUrl } from "@/lib/url";

export function emailLayout({
  title,
  previewText,
  bodyHtml,
  actionButton,
}: {
  title: string;
  previewText?: string;
  bodyHtml: string;
  actionButton?: { label: string; url: string };
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #0f172a; }
    .container { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; }
    .header { background: #4338ca; padding: 32px 32px 24px; text-align: center; }
    .header h1 { margin: 0; color: #ffffff; font-size: 24px; font-weight: 800; letter-spacing: -0.03em; }
    .content { padding: 32px; font-size: 15px; line-height: 1.6; color: #334155; }
    .content p { margin: 0 0 16px; }
    .btn-wrapper { text-align: center; margin: 28px 0; }
    .btn { display: inline-block; background-color: #4338ca; color: #ffffff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; }
    .footer { border-top: 1px solid #f1f5f9; padding: 20px 32px; text-align: center; font-size: 12px; color: #94a3b8; }
    .footer a { color: #64748b; text-decoration: underline; }
  </style>
</head>
<body>
  ${previewText ? `<div style="display:none;font-size:1px;color:#fff;max-height:0;max-width:0;opacity:0;overflow:hidden;">${previewText}</div>` : ""}
  <div class="container">
    <div class="header">
      <h1>Hemigo</h1>
    </div>
    <div class="content">
      ${bodyHtml}
      ${actionButton ? `<div class="btn-wrapper"><a href="${actionButton.url}" class="btn" target="_blank">${actionButton.label}</a></div>` : ""}
    </div>
    <div class="footer">
      <p style="margin:0 0 4px;">Sent by <strong>Hemigo</strong></p>
      <p style="margin:0;">Need help? Contact <a href="mailto:hello@hemigo.com.ng">hello@hemigo.com.ng</a></p>
    </div>
  </div>
</body>
</html>`;
}

export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  const key = process.env.EMAIL_PROVIDER_API_KEY;
  if (!key) {
    console.info(`[Hemigo email pending key] ${subject} → ${to}`);
    return;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Hemigo <hello@hemigo.com.ng>",
        to,
        subject,
        html,
      }),
    });
    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.warn(`[Hemigo email warning] Status ${response.status}: ${errorText}`);
    }
  } catch (error) {
    console.warn("[Hemigo email dispatch failed]", error);
  }
}

export async function sendVerificationEmail({
  to,
  name,
  verificationUrl,
}: {
  to: string;
  name?: string | null;
  verificationUrl: string;
}) {
  const html = emailLayout({
    title: "Verify your Hemigo account",
    previewText: "Confirm your email to get started with Hemigo",
    bodyHtml: `
      <p>Hello${name ? ` ${name}` : ""},</p>
      <p>Welcome to Hemigo! Please confirm your email address to activate your store and begin managing selling windows.</p>
      <p>This verification link will expire in 24 hours.</p>
    `,
    actionButton: {
      label: "Verify Account",
      url: verificationUrl,
    },
  });

  await sendEmail({
    to,
    subject: "Verify your Hemigo account",
    html,
  });
}

export async function sendPasswordResetEmail({
  to,
  resetUrl,
}: {
  to: string;
  resetUrl: string;
}) {
  const html = emailLayout({
    title: "Reset your Hemigo password",
    previewText: "Password reset request for your Hemigo account",
    bodyHtml: `
      <p>We received a request to reset the password for your Hemigo account.</p>
      <p>Click the button below to choose a new password. This link is valid for 30 minutes.</p>
      <p style="font-size:13px;color:#64748b;">If you didn't request a password reset, you can safely ignore this email.</p>
    `,
    actionButton: {
      label: "Reset Password",
      url: resetUrl,
    },
  });

  await sendEmail({
    to,
    subject: "Reset your Hemigo password",
    html,
  });
}

export async function sendOrderReceiptEmail(order: {
  customerEmail: string | null;
  orderNumber: string;
  publicToken: string;
  vendorName?: string;
}) {
  if (!order.customerEmail) return;
  const url = `${getAppUrl()}/receipt/${order.publicToken}`;
  const html = emailLayout({
    title: `Payment Receipt #${order.orderNumber}`,
    previewText: `Payment confirmed for order #${order.orderNumber}`,
    bodyHtml: `
      <p>Thank you for your order!</p>
      <p>Your payment for order <strong>#${order.orderNumber}</strong> has been successfully processed.</p>
      <p>You can view your receipt and fulfillment updates at any time using the link below.</p>
    `,
    actionButton: {
      label: "View Payment Receipt",
      url,
    },
  });

  await sendEmail({
    to: order.customerEmail,
    subject: `Receipt for order #${order.orderNumber}`,
    html,
  });
}

export async function sendVendorOrderNotificationEmail(order: {
  orderNumber: string;
  totalKobo: number;
  customerName?: string | null;
  customerEmail?: string | null;
  fulfillmentType?: string;
  vendorEmail: string;
  vendorName: string;
  itemCount?: number;
  orderId?: string;
}) {
  if (!order.vendorEmail) return;
  const url = `${getAppUrl()}/dashboard/orders`;
  const formattedTotal = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(order.totalKobo / 100).replace("NGN", "₦");

  const html = emailLayout({
    title: `New Order #${order.orderNumber} Received!`,
    previewText: `You just received a new order of ${formattedTotal} on Hemigo`,
    bodyHtml: `
      <p>Congratulations <strong>${order.vendorName}</strong>!</p>
      <p>You have received a new paid order on Hemigo:</p>
      <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 8px;"><strong>Order:</strong> #${order.orderNumber}</p>
        <p style="margin: 0 0 8px;"><strong>Total Paid:</strong> ${formattedTotal}</p>
        <p style="margin: 0 0 8px;"><strong>Customer:</strong> ${order.customerName || "Customer"} ${order.customerEmail ? `(${order.customerEmail})` : ""}</p>
        <p style="margin: 0 0 8px;"><strong>Items:</strong> ${order.itemCount ?? 1}</p>
        <p style="margin: 0;"><strong>Fulfillment:</strong> ${order.fulfillmentType || "Standard"}</p>
      </div>
      <p>Please check your vendor dashboard to prepare this order and manage fulfillment.</p>
    `,
    actionButton: {
      label: "View in Dashboard",
      url,
    },
  });

  await sendEmail({
    to: order.vendorEmail,
    subject: `🎉 New Order #${order.orderNumber} (${formattedTotal})`,
    html,
  });
}

export async function sendOrderFulfillmentEmail(order: {
  customerEmail: string;
  customerName?: string | null;
  orderNumber: string;
  publicToken: string;
  fulfillmentType: string;
  vendorName: string;
  instructionsOrAddress?: string | null;
}) {
  if (!order.customerEmail) return;
  const url = `${getAppUrl()}/order/${order.publicToken}`;
  const isPickup = order.fulfillmentType?.toLowerCase() === "pickup";
  const title = isPickup
    ? `Your order #${order.orderNumber} is ready for pickup!`
    : `Your order #${order.orderNumber} has been fulfilled!`;

  const detailsHtml = order.instructionsOrAddress
    ? `<div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 6px; font-weight: 700; color: #0f172a;">${isPickup ? "Pickup Instructions & Location:" : "Delivery Address:"}</p>
        <p style="margin: 0; color: #334155;">${order.instructionsOrAddress}</p>
       </div>`
    : "";

  const html = emailLayout({
    title,
    previewText: isPickup
      ? `Good news! Your order with ${order.vendorName} is ready for pickup.`
      : `Good news! Your order with ${order.vendorName} has been fulfilled.`,
    bodyHtml: `
      <p>Hello${order.customerName ? ` ${order.customerName}` : ""},</p>
      <p>Great news! <strong>${order.vendorName}</strong> has updated the fulfillment status of your order <strong>#${order.orderNumber}</strong>:</p>
      <p style="font-weight: 700; color: #4338ca; font-size: 16px;">
        ${isPickup ? "🎉 Ready for Pickup" : "🚚 Dispatched / Fulfilled"}
      </p>
      ${detailsHtml}
      <p>You can view full tracking details, download your receipt, or message the seller at any time.</p>
    `,
    actionButton: {
      label: "View Order Status",
      url,
    },
  });

  await sendEmail({
    to: order.customerEmail,
    subject: `Order #${order.orderNumber} update from ${order.vendorName}`,
    html,
  });
}

export async function sendInvoiceEmail(params: {
  customerEmail: string;
  customerName?: string | null;
  invoiceNumber: string;
  orderNumber: string;
  vendorName: string;
  totalKobo: number;
  dueAt: Date;
  publicToken: string;
  inventoryReserved: boolean;
}) {
  const url = `${getAppUrl()}/invoice/${params.publicToken}`;
  const formattedTotal = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(params.totalKobo / 100).replace("NGN", "₦");

  const dueString = params.dueAt.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const html = emailLayout({
    title: `Invoice #${params.invoiceNumber}`,
    previewText: `Invoice for ${formattedTotal} from ${params.vendorName}`,
    bodyHtml: `
      <p>Hello${params.customerName ? ` ${params.customerName}` : ""},</p>
      <p>Your invoice for order <strong>#${params.orderNumber}</strong> with <strong>${params.vendorName}</strong> is ready for payment.</p>
      <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 8px;"><strong>Invoice:</strong> #${params.invoiceNumber}</p>
        <p style="margin: 0 0 8px;"><strong>Total Due:</strong> ${formattedTotal}</p>
        <p style="margin: 0 0 8px;"><strong>Payment Due:</strong> ${dueString}</p>
        <p style="margin: 0; font-size: 13px; color: #64748b;">
          ${params.inventoryReserved ? "🔒 Your items are reserved until the due date." : "⚡ Availability is checked upon payment."}
        </p>
      </div>
      <p>Click below to review the invoice and complete payment securely via Paystack.</p>
    `,
    actionButton: {
      label: "View & Pay Invoice",
      url,
    },
  });

  await sendEmail({
    to: params.customerEmail,
    subject: `Invoice #${params.invoiceNumber} from ${params.vendorName} (${formattedTotal})`,
    html,
  });
}

export async function sendNewMessageNotificationEmail(params: {
  recipientEmail: string;
  recipientName?: string | null;
  senderName: string;
  conversationSubject: string;
  messageBody: string;
  conversationId: string;
}) {
  const url = `${getAppUrl()}/messages/${params.conversationId}`;
  const preview =
    params.messageBody.length > 250
      ? `${params.messageBody.slice(0, 250)}...`
      : params.messageBody;

  const html = emailLayout({
    title: `New message from ${params.senderName}`,
    previewText: `${params.senderName}: "${preview}"`,
    bodyHtml: `
      <p>Hello${params.recipientName ? ` ${params.recipientName}` : ""},</p>
      <p>You have received a new message regarding <strong>${params.conversationSubject}</strong>:</p>
      <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0; border-left: 4px solid #4338ca;">
        <p style="margin: 0 0 6px; font-weight: 700; color: #0f172a; font-size: 13px;">${params.senderName} wrote:</p>
        <p style="margin: 0; white-space: pre-wrap; font-size: 14px; color: #334155;">${preview}</p>
      </div>
      <p>Click below to open your chat and reply directly.</p>
    `,
    actionButton: {
      label: "Reply on Hemigo",
      url,
    },
  });

  await sendEmail({
    to: params.recipientEmail,
    subject: `💬 New message from ${params.senderName}: ${params.conversationSubject}`,
    html,
  });
}

export async function sendCopywritingRequestNotificationEmails(params: {
  vendorName: string;
  vendorEmail: string;
  audience: string;
  tone: string;
  notes?: string | null;
  windowName?: string | null;
  isFree: boolean;
}) {
  const url = `${getAppUrl()}/dashboard/services/copywriting`;

  // 1. Send confirmation to the vendor
  const vendorHtml = emailLayout({
    title: "We received your copywriting brief! ✨",
    previewText: `Your launch copy request for ${params.vendorName} is being reviewed.`,
    bodyHtml: `
      <p>Hello <strong>${params.vendorName}</strong>,</p>
      <p>Thank you for requesting professional sales copy for your launch.</p>
      <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 6px;"><strong>Target Audience:</strong> ${params.audience}</p>
        <p style="margin: 0 0 6px;"><strong>Tone:</strong> ${params.tone}</p>
        ${params.windowName ? `<p style="margin: 0 0 6px;"><strong>Hemigo Window:</strong> ${params.windowName}</p>` : ""}
        ${params.notes ? `<p style="margin: 0;"><strong>Notes:</strong> ${params.notes}</p>` : ""}
      </div>
      <p>Our copywriters will draft your high-converting storefront copy, WhatsApp broadcast, and social captions. You will find them in your dashboard once ready.</p>
    `,
    actionButton: {
      label: "View Copywriting Service",
      url,
    },
  });

  await sendEmail({
    to: params.vendorEmail,
    subject: "✨ Copywriting brief received — Hemigo",
    html: vendorHtml,
  });

  // 2. Alert the internal team
  const internalEmail = process.env.NOTIFICATION_INTERNAL_EMAIL || "hello@hemigo.com.ng";
  const internalHtml = emailLayout({
    title: `New Copywriting Request: ${params.vendorName}`,
    previewText: `New brief from ${params.vendorName} (${params.isFree ? "Free first request" : "Paid"})`,
    bodyHtml: `
      <p>A vendor just submitted a new copywriting request on Hemigo:</p>
      <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 6px;"><strong>Vendor:</strong> ${params.vendorName} (${params.vendorEmail})</p>
        <p style="margin: 0 0 6px;"><strong>Type:</strong> ${params.isFree ? "First Request (Free)" : "Standard"}</p>
        <p style="margin: 0 0 6px;"><strong>Audience:</strong> ${params.audience}</p>
        <p style="margin: 0 0 6px;"><strong>Tone:</strong> ${params.tone}</p>
        ${params.windowName ? `<p style="margin: 0 0 6px;"><strong>Window:</strong> ${params.windowName}</p>` : ""}
        ${params.notes ? `<p style="margin: 0;"><strong>Notes:</strong> ${params.notes}</p>` : ""}
      </div>
    `,
  });

  await sendEmail({
    to: internalEmail,
    subject: `📝 [Brief] ${params.vendorName}: ${params.tone} copy requested`,
    html: internalHtml,
  });
}
