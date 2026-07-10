import Link from "next/link";
import { BeaconMark, Wordmark } from "./brand";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-grid-dark relative flex min-h-dvh items-center justify-center bg-ink-950 px-4">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(500px 260px at 50% 0%, rgba(58,227,143,0.12) 0%, transparent 65%)",
        }}
      />
      <div className="relative w-full max-w-sm">
        <Link href="/" className="mb-7 flex items-center justify-center gap-2.5">
          <BeaconMark size={34} />
          <Wordmark dark />
        </Link>
        <div className="rounded-xl border border-white/10 bg-ink-900/90 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.5)] backdrop-blur">
          <h1 className="text-lg font-bold tracking-tight text-white">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-white/50">{subtitle}</p>
          {children}
        </div>
        <p className="kicker mt-5 text-center text-white/25">
          ai support chat · uptime · status pages
        </p>
      </div>
    </div>
  );
}
