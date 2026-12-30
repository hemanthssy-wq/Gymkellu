import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { AuthShell } from "@/components/auth-shell";
import { confirmLink } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Open your account", referrer: "no-referrer" };

// The link works once. Chat apps open links to build a preview, so the token is
// only used up when a person presses the button.
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const { token } = await searchParams;
  return (
    <AuthShell title="You're almost in" description="Press Continue to open your Gymkellu account and choose a password.">
      <ActionForm action={confirmLink} submitLabel="Continue">
        <input type="hidden" name="token" value={typeof token === "string" ? token : ""} />
      </ActionForm>
    </AuthShell>
  );
}
