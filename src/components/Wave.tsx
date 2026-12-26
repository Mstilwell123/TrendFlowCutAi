type Span = { start: number; end: number; action: "keep" | "cut" };

/** Decorative sound wave. With segments, red bars mark the real share of time that was cut. */
export function Wave({ segments, bars = 46 }: { segments?: Span[]; bars?: number }) {
  const duration = segments?.reduce((max, item) => Math.max(max, item.end), 0) ?? 0;
  return (
    <div className="wave" aria-hidden="true">
      {Array.from({ length: bars }, (_, index) => {
        const from = (index / bars) * duration;
        const to = ((index + 1) / bars) * duration;
        const cutTime =
          segments
            ?.filter((item) => item.action === "cut")
            .reduce(
              (sum, item) => sum + Math.max(0, Math.min(to, item.end) - Math.max(from, item.start)),
              0,
            ) ?? 0;
        const cut = duration > 0 && cutTime * 2 > to - from;
        const height = cut
          ? 22
          : Math.round(25 + 75 * Math.abs(Math.sin(index * 1.7) * Math.cos(index * 0.53 + 1)));
        return <i key={index} className={cut ? "cut" : ""} style={{ height: `${height}%` }} />;
      })}
    </div>
  );
}
