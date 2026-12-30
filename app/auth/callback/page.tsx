"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/browser";

/** Where the emailed password reset link lands. The session arrives after the #. */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const finish = async () => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      window.history.replaceState(null, "", window.location.pathname);
      const access_token = hash.get("access_token");
      const refresh_token = hash.get("refresh_token");
      if (!access_token || !refresh_token) throw { code: "otp_expired" };
      const { error } = await createClient().auth.setSession({ access_token, refresh_token });
      if (error) throw error;
      router.replace("/auth/set-password");
    };
    finish().catch((e) => setError(friendlyError(e)));
  }, [router]);

  return (
    <AuthShell title={error ? "That link didn't work" : "Opening your account"} description={error ?? "One moment."}>
      {error && <Button asChild size="lg" className="w-full"><Link href="/forgot-password">Request a new link</Link></Button>}
    </AuthShell>
  );
}
