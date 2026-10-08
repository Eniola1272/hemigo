import { randomUUID } from "node:crypto";
import { put, del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { avatarFileType, MAX_AVATAR_BYTES } from "@/lib/avatar";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: "Profile uploads are not configured yet." }, { status: 503 });
  if (Number(request.headers.get("content-length")) > MAX_AVATAR_BYTES + 65536) {
    return NextResponse.json({ error: "Choose a picture smaller than 2 MB." }, { status: 413 });
  }
  let blobUrl: string | undefined;
  try {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || !file.size || file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json({ error: "Choose a JPG, PNG or WebP picture smaller than 2 MB." }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extension = avatarFileType(bytes, file.type);
    if (!extension) return NextResponse.json({ error: "Only JPG, PNG and WebP pictures are supported." }, { status: 400 });
    const blob = await put(`avatars/${user.id}/${randomUUID()}.${extension}`, file, { access: "public", contentType: file.type });
    blobUrl = blob.url;
    await db.user.update({ where: { id: user.id }, data: { avatarUrl: blob.url } });
    return NextResponse.json({ avatarUrl: blob.url });
  } catch {
    if (blobUrl) await del(blobUrl).catch(() => {});
    return NextResponse.json({ error: "Could not save your picture. Please try again." }, { status: 500 });
  }
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  await db.user.update({ where: { id: user.id }, data: { avatarUrl: null } });
  return NextResponse.json({ avatarUrl: user.googleAvatarUrl });
}
