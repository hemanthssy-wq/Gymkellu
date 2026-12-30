import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <AuthShell title="Page not found" description="It may have been moved or deleted.">
      <Button asChild size="lg" className="w-full"><Link href="/">Go to Home</Link></Button>
    </AuthShell>
  );
}
