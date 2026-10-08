export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function googlePictureUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      (url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com"))
      ? url.href : null;
  } catch { return null; }
}

export function avatarUrl(user: { avatarUrl?: string | null; googleAvatarUrl?: string | null }) {
  return user.avatarUrl || user.googleAvatarUrl || null;
}

export function avatarFileType(bytes: Uint8Array, mime: string) {
  const starts = (signature: number[]) => signature.every((v, i) => bytes[i] === v);
  if (mime === "image/png" && starts([137,80,78,71,13,10,26,10])) return "png";
  if (mime === "image/jpeg" && starts([255,216,255])) return "jpg";
  if (mime === "image/webp" && starts([82,73,70,70]) &&
    [87,69,66,80].every((v, i) => bytes[i + 8] === v)) return "webp";
  return null;
}
