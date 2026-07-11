export function Stars({ rating }: { rating: number }) {
  return (
    <span
      className="shrink-0 font-mono text-xs tracking-tight text-amber-500"
      aria-label={`${rating} out of 5 stars`}
    >
      {"★".repeat(Math.max(0, Math.min(5, rating)))}
      <span className="text-gray-300">{"★".repeat(5 - Math.max(0, Math.min(5, rating)))}</span>
    </span>
  );
}
