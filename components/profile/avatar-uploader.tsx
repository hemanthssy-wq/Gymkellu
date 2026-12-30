"use client";

import { Camera, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/misc";
import { setAvatar } from "@/lib/actions/profile";
import { AVATAR_BUCKET } from "@/lib/constants";
import { friendlyError } from "@/lib/errors";
import { toJpeg } from "@/lib/resize-image";
import { createClient } from "@/lib/supabase/browser";

export function AvatarUploader({ userId, name, url }: { userId: string; name: string; url: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const photo = await toJpeg(file, { maxSize: 320, square: true });
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error } = await createClient().storage.from(AVATAR_BUCKET).upload(path, photo, { contentType: "image/jpeg" });
      if (error) throw error;
      const result = await setAvatar(path);
      if (!result.ok) throw new Error(result.error);
      toast.success("Photo updated.");
    } catch (error) {
      toast.error(friendlyError(error, error instanceof Error ? error.message : undefined));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Profile photo" onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void upload(file);
      }} />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label="Change your photo" className="relative rounded-full">
        <Avatar name={name} url={url} size="lg" />
        <span className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full border-2 border-bg bg-lime text-on-lime">
          {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />}
        </span>
      </button>
    </>
  );
}
