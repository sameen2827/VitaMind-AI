import { cn } from "@/lib/utils";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  gradient?: boolean;
  glow?: boolean;
}

export function GlassCard({
  className,
  children,
  gradient = false,
  glow = false,
  ...props
}: GlassCardProps) {
  return (
    <div
      className={cn(
        "glass-card rounded-2xl p-6 transition-all duration-300",
        gradient && "gradient-border",
        glow && "shadow-lg shadow-primary/10",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
