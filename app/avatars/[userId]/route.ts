import { AVATAR_BUCKET } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

/** Serves a member's photo, but only to people the database lets see it. */
export async function GET(_: Request, { params }: RouteContext<"/avatars/[userId]">) {
  const { userId } = await params;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("avatar_path").eq("id", userId).maybeSingle();
  if (!profile?.avatar_path) return new Response(null, { status: 404 });
  const { data: file } = await supabase.storage.from(AVATAR_BUCKET).download(profile.avatar_path);
  if (!file) return new Response(null, { status: 404 });
  return new Response(file, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
