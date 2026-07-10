import type { DayUptime } from "@/lib/services/uptime";

function barColor(pct: number | null): string {
  if (pct === null) return "bg-gray-200";
  if (pct >= 99) return "bg-brand-500";
  if (pct >= 90) return "bg-amber-400";
  return "bg-red-500";
}

export function UptimeBars({ days }: { days: DayUptime[] }) {
  return (
    <div className="flex h-9 items-stretch gap-[2px]">
      {days.map((d) => (
        <div
          key={d.date}
          title={`${d.date}: ${d.uptimePct === null ? "no data" : d.uptimePct.toFixed(2) + "% uptime"}`}
          className={`min-w-[3px] flex-1 rounded-[2px] transition-transform hover:scale-y-110 ${barColor(d.uptimePct)}`}
        />
      ))}
    </div>
  );
}
