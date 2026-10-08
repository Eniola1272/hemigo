"use client";

import { useState } from "react";
import { initials, cn } from "@/lib/utils";

export function UserAvatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return <span className={cn("inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-xs font-bold text-indigo-700", className)}>
    {src && src !== failedUrl ?
      // External avatars are rendered directly, without proxying arbitrary URLs through Next Image.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={`${name}'s profile picture`} className="size-full object-cover" referrerPolicy="no-referrer" onError={() => setFailedUrl(src)} />
      : <span aria-label={name}>{initials(name) || "?"}</span>}
  </span>;
}
