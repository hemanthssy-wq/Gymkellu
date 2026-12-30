import type { ReactNode } from "react";
import { Logo } from "./logo";

export function AuthShell({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 pt-[calc(2rem+var(--safe-top))] pb-[calc(2rem+var(--safe-bottom))]">
      <Logo />
      <h1 className="display mt-10 text-3xl">{title}</h1>
      {description && <p className="mt-3 text-muted">{description}</p>}
      <div className="mt-8">{children}</div>
    </main>
  );
}
