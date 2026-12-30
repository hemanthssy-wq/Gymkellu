import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuthShell } from "@/components/auth-shell";
import { Field, Input } from "@/components/ui/field";
import { setPassword } from "@/lib/actions/auth";
import { MIN_PASSWORD_LENGTH } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Choose a password" };

export default async function SetPasswordPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login");
  return (
    <AuthShell title="Choose a password" description="You'll use it with your email whenever you log in.">
      <ActionForm action={setPassword} submitLabel="Save password">
        {/* Lets password managers save the right account. */}
        <input type="email" name="email" autoComplete="username" value={data.claims.email ?? ""} readOnly hidden />
        <Field label="New password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
          <Input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
        </Field>
        <Field label="New password again">
          <Input name="confirm" type="password" autoComplete="new-password" required />
        </Field>
      </ActionForm>
    </AuthShell>
  );
}
