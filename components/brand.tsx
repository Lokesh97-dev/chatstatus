export function BeaconMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0a100d" />
      <circle cx="32" cy="32" r="5" fill="#3ae38f" />
      <circle cx="32" cy="32" r="13" stroke="#3ae38f" strokeWidth="2.5" fill="none" opacity="0.55" />
      <circle cx="32" cy="32" r="21" stroke="#3ae38f" strokeWidth="2.5" fill="none" opacity="0.25" />
      <path d="M32 32 L47 17" stroke="#3ae38f" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`font-mono text-[15px] font-semibold tracking-[0.22em] ${dark ? "text-white" : "text-gray-900"}`}
    >
      BEACON
    </span>
  );
}
