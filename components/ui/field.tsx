import { cloneElement, isValidElement, useId, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// 16px text stops iPhones from zooming in when a field is tapped.
const control =
  "w-full rounded-xl border border-line bg-raised px-3.5 text-base text-ink placeholder:text-muted/70 transition-colors hover:border-line-strong focus:border-lime focus:outline-none disabled:opacity-50";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-24 py-3 leading-relaxed", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        control,
        "h-12 appearance-none bg-[url('/images/chevron.svg')] bg-[length:16px] bg-[position:right_0.875rem_center] bg-no-repeat pr-10",
        className,
      )}
      {...props}
    />
  );
}

export function Field({ label, hint, children, className }: {
  label: string; hint?: ReactNode; children: ReactNode; className?: string;
}) {
  const id = useId();
  // The hint sits outside the label so screen readers read it as a description, not as the name.
  const control = hint && isValidElement(children)
    ? cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, { "aria-describedby": id })
    : children;
  return (
    <div className={className}>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{label}</span>
        {control}
      </label>
      {hint && <p id={id} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-xl bg-coral-dim px-3.5 py-3 text-sm text-coral">{children}</p>;
}
