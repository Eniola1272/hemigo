import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { registerSchema } from "@/lib/validation/auth";
import { randomBytes } from "node:crypto";
import { createSession, hashToken } from "@/lib/auth/session";
import { sendVerificationEmail } from "@/lib/email";
import { notifyAdminNewUser } from "@/lib/admin-notifications";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import { getAppUrl } from "@/lib/url";

export async function POST(request: Request) {
  const parsed = registerSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your details." }, { status: 400 });
  try{await enforceAuthRateLimit("register",parsed.data.email,5,60*60_000)}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Too many attempts."},{status:429})}
  const exists = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (exists) return NextResponse.json({ error: "An account already exists for this email." }, { status: 409 });

  const hasEmailKey = Boolean(process.env.EMAIL_PROVIDER_API_KEY);

  const user = await db.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await hash(parsed.data.password, 12),
      emailVerifiedAt: hasEmailKey ? null : new Date(),
    },
  });
  const verificationToken = randomBytes(32).toString("base64url");
  await db.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(verificationToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
    },
  });
  const appUrl = getAppUrl(request);
  const verificationUrl = `${appUrl}/api/auth/verify-email?token=${verificationToken}`;
  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verificationUrl,
    });
  } catch (emailErr) {
    console.warn("[Register email warning]", emailErr);
  }

  // Notify admin asynchronously (Email & Telegram)
  notifyAdminNewUser({
    name: user.name,
    email: user.email,
    provider: "Email & Password",
  }).catch((err) => console.warn("[Admin notify error on register]", err));

  if (!hasEmailKey) {
    await createSession(user.id);
  }

  return NextResponse.json(
    {
      user: { id: user.id, name: user.name, email: user.email },
      verificationRequired: hasEmailKey,
      autoVerified: !hasEmailKey,
      devVerificationUrl: process.env.NODE_ENV !== "production" ? verificationUrl : undefined,
    },
    { status: 201 }
  );
}
