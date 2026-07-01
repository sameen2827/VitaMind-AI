import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} VitaMind AI. Educational wellness only.
        </p>
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href="/legal/privacy" className="text-muted-foreground hover:text-foreground">
            Privacy
          </Link>
          <Link href="/legal/terms" className="text-muted-foreground hover:text-foreground">
            Terms
          </Link>
          <Link
            href="/legal/medical-disclaimer"
            className="text-muted-foreground hover:text-foreground"
          >
            Medical Disclaimer
          </Link>
        </div>
      </div>
    </footer>
  );
}
