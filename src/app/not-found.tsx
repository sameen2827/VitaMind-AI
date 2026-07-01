import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/shared/glass-card";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-mesh p-4">
      <GlassCard className="max-w-md p-12 text-center" glow>
        <p className="text-6xl font-bold gradient-text">404</p>
        <h1 className="mt-4 text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist.
        </p>
        <Button className="mt-6" asChild>
          <Link href="/">Go home</Link>
        </Button>
      </GlassCard>
    </div>
  );
}
