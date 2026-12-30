import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { isConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Set up" };
export const dynamic = "force-dynamic";

const code = "rounded-md bg-raised px-1.5 py-0.5 font-mono text-[13px] break-all";

/** Shown until the app knows which Supabase project to use. */
export default function SetupPage() {
  if (isConfigured) redirect("/");
  return (
    <AuthShell title="Connect Supabase" description="The app is running, but it doesn't know its database yet.">
      <ol className="list-decimal space-y-4 pl-5 marker:text-muted">
        <li>Open your project on supabase.com, then Project Settings, then API Keys.</li>
        <li>On your computer, copy the file <code className={code}>.env.example</code> to <code className={code}>.env.local</code> and fill in the values. On Vercel, add them under Settings, Environment Variables.</li>
        <li>Restart the app, or redeploy it on Vercel.</li>
      </ol>
      <p className="mt-6 text-sm text-muted">README.md walks through every step.</p>
    </AuthShell>
  );
}
