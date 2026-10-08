import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { ProfilePictureForm } from "@/components/profile-picture-form";
import { Navbar } from "@/components/marketing/navbar";
import { db } from "@/lib/db";
import { avatarUrl } from "@/lib/avatar";

export const metadata: Metadata = { title: "Your profile", robots: { index: false, follow: false } };
export default async function ProfilePage() {
  const user = await requireUser();
  const hasVendor = Boolean(await db.vendorMember.findFirst({ where: { userId: user.id }, select: { id: true } }));
  const name = user.name || user.email;
  return <main className="min-h-screen bg-slate-50"><Navbar user={{ name, hasVendor, avatarUrl: avatarUrl(user) }} />
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-10"><h1 className="text-3xl font-bold">Your profile</h1><p>{name} · {user.email}</p>
      <ProfilePictureForm user={{ name, avatarUrl: user.avatarUrl, googleAvatarUrl: user.googleAvatarUrl }} />
    </div></main>;
}
