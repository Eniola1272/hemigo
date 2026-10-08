"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { avatarUrl, MAX_AVATAR_BYTES } from "@/lib/avatar";

export function ProfilePictureForm({ user }: { user: { name: string; avatarUrl: string | null; googleAvatarUrl: string | null } }) {
  const router = useRouter();
  const [picture, setPicture] = useState(avatarUrl(user));
  const [custom, setCustom] = useState(Boolean(user.avatarUrl));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(file?: File) {
    if (file && (file.size > MAX_AVATAR_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      setMessage("Choose a JPG, PNG or WebP picture smaller than 2 MB."); return;
    }
    setBusy(true); setMessage("");
    try {
      const body = new FormData();
      if (file) body.set("file", file);
      const response = await fetch("/api/profile/avatar", { method: file ? "POST" : "DELETE", ...(file ? { body } : {}) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save your picture.");
      setPicture(result.avatarUrl); setCustom(Boolean(file));
      setMessage("Profile picture updated."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save your picture."); }
    finally { setBusy(false); }
  }
  return <section className="card space-y-4 p-6" aria-busy={busy}>
    <h2 className="text-xl font-bold">Profile picture</h2>
    <UserAvatar name={user.name} src={picture} className="size-24 text-2xl" />
    <p className="text-sm text-slate-500">Upload a JPG, PNG or WebP (up to 2 MB). Your upload takes priority over your Google picture. Profile pictures are public.</p>
    <label className="block text-sm font-semibold">Upload profile picture
      <input className="mt-2 block w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void save(file); }} />
    </label>
    {custom && <Button tone="secondary" disabled={busy} onClick={() => void save()}>{user.googleAvatarUrl ? "Use Google picture" : "Remove uploaded picture"}</Button>}
    {!user.googleAvatarUrl && <p className="text-sm text-slate-500">Sign in with Google to import your Google profile picture.</p>}
    <p role="status" aria-live="polite" className="text-sm">{busy ? "Saving picture…" : message}</p>
  </section>;
}
