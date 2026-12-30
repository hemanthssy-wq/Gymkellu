import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isTimeZone, todayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { CurrentMember, MemberProfile, WeightUnit } from "@/types";

export function avatarUrl(userId: string, path: string | null) {
  // The path changes with every upload, so it doubles as a cache key.
  return path ? `/avatars/${userId}?v=${encodeURIComponent(path.split("/").pop()!)}` : null;
}

/** The signed-in member. Runs once per request, however often it is called. */
export const getMember = cache(async (): Promise<CurrentMember> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) redirect("/login");

  const { data, error } = await supabase
    .from("group_members")
    .select("role, group_id, groups(name, max_members), profiles(display_name, avatar_path, weight_unit, default_rest_seconds)")
    .eq("user_id", auth.claims.sub)
    .maybeSingle();
  if (error) throw error;
  if (!data?.groups || !data.profiles) redirect("/auth/no-access");

  const tz = (await cookies()).get("tz")?.value;
  const zone = tz ? decodeURIComponent(tz) : undefined;
  return {
    id: auth.claims.sub,
    name: data.profiles.display_name,
    role: data.role,
    avatarUrl: avatarUrl(auth.claims.sub, data.profiles.avatar_path),
    avatarPath: data.profiles.avatar_path,
    groupId: data.group_id,
    groupName: data.groups.name,
    maxMembers: data.groups.max_members,
    weightUnit: data.profiles.weight_unit as WeightUnit,
    defaultRest: data.profiles.default_rest_seconds,
    today: todayIn(isTimeZone(zone) ? zone : "UTC"),
  };
});

/** For admin-only pages. The database refuses non-admins as well. */
export async function requireAdminPage() {
  const member = await getMember();
  if (member.role !== "admin") redirect("/");
  return member;
}

/** Everybody in the group, the signed-in member first. */
export const getMembers = cache(async (): Promise<MemberProfile[]> => {
  const me = await getMember();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_members")
    .select("role, created_at, profiles(id, display_name, avatar_path)")
    .order("created_at");
  if (error) throw error;
  return data
    .flatMap((m) =>
      m.profiles
        ? [{
            id: m.profiles.id,
            name: m.profiles.display_name,
            role: m.role,
            avatarUrl: avatarUrl(m.profiles.id, m.profiles.avatar_path),
          }]
        : [])
    .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id));
});
