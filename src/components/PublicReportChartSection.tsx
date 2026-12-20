import type { LeverChartDatum } from "./LeverBreakdownChart";

function formatUsdShort(amount: number): string {
  if (amount >= 1000) {
    return `$${(amount / 1000).toFixed(amount >= 10_000 ? 1 : 2).replace(/\.00$/, "")}k`;
  }
  return `$${Math.round(amount)}`;
}

/**
 * Lightweight, zero-JS responsive SVG bar chart for public /r/[slug] reports.
 * Keeps initial mobile Total Blocking Time near 0ms while preserving full visual clarity.
 */
export function PublicReportChartSection({
  data,
}: {
  data: LeverChartDatum[];
}) {
  const maxSavings = Math.max(1, ...data.map((d) => d.savings));
  const chartWidth = 680;
  const chartHeight = 240;
  const padLeft = 58;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 38;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;
  const slotWidth = plotWidth / Math.max(1, data.length);
  const barWidth = Math.min(64, slotWidth * 0.56);

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="mt-5 w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        role="img"
        aria-label="Bar chart of monthly savings by sequential optimization lever"
        className="h-64 w-full"
      >
        {ticks.map((ratio) => {
          const y = padTop + plotHeight * (1 - ratio);
          const tickVal = maxSavings * ratio;
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                stroke="#e4e4e7"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#52525b"
              >
                {formatUsdShort(tickVal)}
              </text>
            </g>
          );
        })}

        {data.map((item, idx) => {
          const barHeight = Math.max(
            item.savings > 0 ? 4 : 0,
            (item.savings / maxSavings) * plotHeight,
          );
          const x = padLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = padTop + plotHeight - barHeight;
          const centerX = x + barWidth / 2;

          return (
            <g key={item.name}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={6}
                fill={item.color}
              />
              <text
                x={centerX}
                y={Math.max(14, y - 6)}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#18181b"
              >
                {formatUsdShort(item.savings)}
              </text>
              <text
                x={centerX}
                y={chartHeight - 14}
                textAnchor="middle"
                fontSize="11"
                fill="#52525b"
              >
                {item.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
