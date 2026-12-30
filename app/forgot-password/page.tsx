import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AuthShell } from "@/components/auth-shell";
import { Field, Input } from "@/components/ui/field";
import { requestPasswordReset } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email and we'll send you a link. If nothing arrives, ask your admin: they can create a reset link for you on the Members page."
    >
      <ActionForm
        action={requestPasswordReset}
        submitLabel="Send reset link"
        done={
          <p role="status" className="rounded-xl bg-lime-dim p-4 text-sm">
            If that email has an account, a reset link is on its way. Check your spam folder too.
          </p>
        }
      >
        <Field label="Email">
          <Input name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" required />
        </Field>
      </ActionForm>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="inline-block p-2 text-muted underline underline-offset-4 hover:text-ink">Back to log in</Link>
      </p>
    </AuthShell>
  );
}
