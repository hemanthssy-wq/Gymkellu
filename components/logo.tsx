/** A weight plate with a notch cut out, so it reads as a G. Same drawing as the app icon. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M52.8 20a24 24 0 1 0 3.2 12H36" fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="5.5" fill="currentColor" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className="size-8 text-lime" />
      <span className="display text-xl">Gymkellu</span>
    </span>
  );
}
