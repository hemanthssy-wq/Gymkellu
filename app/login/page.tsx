import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AuthShell } from "@/components/auth-shell";
import { ResetLinkCatcher } from "@/components/reset-link-catcher";
import { Field, Input } from "@/components/ui/field";
import { signIn } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return (
    <AuthShell title="Welcome back" description="This app is private. Log in with the account your admin set up for you.">
      <ResetLinkCatcher />
      <ActionForm action={signIn} submitLabel="Log in">
        <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
        <Field label="Email">
          <Input name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" required />
        </Field>
        <Field label="Password">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
      </ActionForm>
      <p className="mt-6 text-center text-sm">
        <Link href="/forgot-password" className="inline-block p-2 text-muted underline underline-offset-4 hover:text-ink">Forgot your password?</Link>
      </p>
    </AuthShell>
  );
}
