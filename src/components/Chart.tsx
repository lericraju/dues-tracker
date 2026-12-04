import { useState } from 'react';
import { ACCOUNTS } from '../seed';
import type { MonthRow } from '../lib/metrics';
import { fmt0, monthLabel, monthShort } from '../lib/format';

const W = 900;
const H = 340;
const PAD = { top: 26, right: 12, bottom: 42, left: 12 };
const PLOT_H = H - PAD.top - PAD.bottom;

function niceCeiling(max: number): number {
  if (max <= 0) return 1000;
  const target = max / 4;
  const magnitudes = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
  const step = magnitudes.find((value) => value >= target) ?? 100000;
  return Math.ceil(max / step) * step;
}

export function Chart({ rows, average }: { rows: MonthRow[]; average: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const ceiling = niceCeiling(Math.max(...rows.map((row) => row.total), 1));
  const band = (W - PAD.left - PAD.right) / Math.max(rows.length, 1);
  const barW = Math.min(44, band * 0.52);
  const yFor = (value: number) => PAD.top + PLOT_H - (value / ceiling) * PLOT_H;
  const ticks = [0, 1, 2, 3, 4].map((index) => (ceiling / 4) * index);

  if (!rows.length) {
    return <div className="chart-empty">No scheduled months yet — add a purchase or extend the timeline.</div>;
  }

  return (
    <div className="chart-shell">
      <div className="chart-scroll">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="chart"
          role="img"
          aria-label={`Monthly scheduled payments from ${monthLabel(rows[0].month)} to ${monthLabel(
            rows[rows.length - 1].month,
          )}`}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={yFor(tick)}
                y2={yFor(tick)}
                className="chart-grid"
              />
              <text x={PAD.left} y={yFor(tick) - 8} className="chart-tick">
                {tick === 0 ? '0' : `${fmt0(tick).replace('₹', '₹ ')}`}
              </text>
            </g>
          ))}

          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={yFor(average)}
            y2={yFor(average)}
            className="chart-avg-line"
          />
          <text x={W - PAD.right} y={yFor(average) - 8} className="chart-avg-label" textAnchor="end">
            avg {fmt0(average)}
          </text>

          {rows.map((row, index) => {
            const center = PAD.left + band * index + band / 2;
            const x = center - barW / 2;
            let cursor = 0;
            const isHovered = hover === index;

            return (
              <g
                key={row.month}
                onPointerEnter={() => setHover(index)}
                onPointerLeave={() => setHover(null)}
                className={hover !== null && !isHovered ? 'chart-band dim' : 'chart-band'}
              >
                <rect
                  x={PAD.left + band * index}
                  y={PAD.top}
                  width={band}
                  height={PLOT_H}
                  className="chart-band-bg"
                />
                {ACCOUNTS.map((account) => {
                  const amount = row.amounts[account.id];
                  const bottom = cursor;
                  cursor += amount;
                  if (amount <= 0) return null;
                  const height = (amount / ceiling) * PLOT_H;
                  const top = yFor(bottom + amount);
                  return (
                    <rect
                      key={account.id}
                      x={x}
                      y={top}
                      width={barW}
                      height={Math.max(height - 2, 3)}
                      rx={4}
                      className={`bar-seg ${account.id}`}
                      style={{ animationDelay: `${index * 45}ms` }}
                    />
                  );
                })}
                <text x={center} y={H - 22} className="chart-month">
                  {monthShort(row.month)}
                </text>
                {(index === 0 || row.month.endsWith('-01')) && (
                  <text x={center} y={H - 10} className="chart-year">
                    {row.month.slice(0, 4)}
                  </text>
                )}
                {row.total > 0 && row.paidTotal >= row.total ? (
                  <circle cx={center} cy={H - 32} r={2.5} className="chart-paid-dot" />
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      {hover !== null && rows[hover] ? (
        <div
          className="chart-tip"
          style={{ left: `${((hover + 0.5) / rows.length) * 100}%` }}
          role="status"
        >
          <strong>{monthLabel(rows[hover].month)}</strong>
          <span className="chart-tip-total">{fmt0(rows[hover].total)}</span>
          {ACCOUNTS.map((account) => (
            <span key={account.id} className="chart-tip-row">
              <i className={`dot ${account.id}`} />
              {account.short}
              <b>{fmt0(rows[hover].amounts[account.id])}</b>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
