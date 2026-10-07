import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import { db } from "@/lib/db";
import { emailLayout, sendEmail } from "@/lib/email";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().transform((value) => value.toLowerCase()),
  topic: z.enum([
    "General enquiry",
    "Seller support",
    "Buyer support",
    "Payments and billing",
    "Partnerships",
    "Privacy and safety",
  ]),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(20).max(4000),
  website: z.string().max(0).optional().or(z.literal("")),
});

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character]!);
}

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  if (payload?.website) return NextResponse.json({ success: true });
  const parsed = contactSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Check your message." },
      { status: 400 },
    );
  }
  try {
    await enforceAuthRateLimit("contact", parsed.data.email, 5, 60 * 60_000);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Please wait before trying again." },
      { status: 429 },
    );
  }

  const inquiryData = {
    name: parsed.data.name,
    email: parsed.data.email,
    topic: parsed.data.topic,
    subject: parsed.data.subject,
    message: parsed.data.message,
  };
  const inquiry = await db.contactInquiry.create({ data: inquiryData });
  const supportEmail = process.env.CONTACT_EMAIL || "hello@hemigo.com.ng";
  const safe = Object.fromEntries(
    Object.entries(inquiryData).map(([key, value]) => [key, escapeHtml(value)]),
  );
  const adminHtml = emailLayout({
    title: `Contact Inquiry: ${safe.subject}`,
    previewText: `New message from ${safe.name} regarding ${safe.topic}`,
    bodyHtml: `
      <p>A new contact inquiry was submitted on Hemigo:</p>
      <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 8px;"><strong>From:</strong> ${safe.name} (${safe.email})</p>
        <p style="margin: 0 0 8px;"><strong>Topic:</strong> ${safe.topic}</p>
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${safe.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Message:</strong></p>
        <p style="margin: 0; color: #334155; white-space: pre-wrap;">${safe.message}</p>
      </div>
      <p style="font-size: 12px; color: #64748b;">Inquiry ID: ${inquiry.id}</p>
    `,
  });

  const userHtml = emailLayout({
    title: "We received your message",
    previewText: `Thanks for contacting Hemigo regarding ${safe.subject}`,
    bodyHtml: `
      <p>Hi <strong>${safe.name}</strong>,</p>
      <p>Thanks for contacting Hemigo about <strong>“${safe.subject}”</strong>. We have received your inquiry and our support team will review it and reply as soon as possible.</p>
      <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 6px;"><strong>Topic:</strong> ${safe.topic}</p>
        <p style="margin: 0; font-size: 12px; color: #64748b;">Reference: #${inquiry.id.slice(-8).toUpperCase()}</p>
      </div>
      <p>Need urgent assistance? You can also reply directly to this email.</p>
    `,
  });

  const deliveries = await Promise.allSettled([
    sendEmail({
      to: supportEmail,
      subject: `[Hemigo contact] ${parsed.data.subject}`,
      html: adminHtml,
    }),
    sendEmail({
      to: parsed.data.email,
      subject: "We received your Hemigo message",
      html: userHtml,
    }),
  ]);
  for (const delivery of deliveries) {
    if (delivery.status === "rejected") console.error("Contact email failed", delivery.reason);
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
