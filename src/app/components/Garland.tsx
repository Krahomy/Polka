import { useId } from 'react';

// New Year garland under the shelf board. Switched by hand: true for the holidays, false after.
export const GARLAND_ENABLED = true;

// One segment is five lamps on a wire (from codepen.io/stgnmpkr-the-reactor/pen/PwYpNMP, MIT).
// Lamps overlap by their negative margins, so a segment is 289px wide.
const SEGMENT_WIDTH = 289;

// Glow around each lamp: blur radius, brightness multiplier, and how far the filter area reaches past the lamp so the blur isn't cut off
const GLOW_BLUR = 6;
const GLOW_STRENGTH = 2.2;
const GLOW_PAD = 8;

const LAMPS = [
  {
    width: 64, height: 20,
    wire: 'M8 5c21.703 3.116 34.075 4 56 4',
    glow: 'M9.5 14c-1.313 0-2.102-1-2.89-2.75-.745-1.655-1.056-3.784.54-4.75.713-.432 1.044-.5 2.35-.5s1.637.068 2.35.5c1.596.966 1.285 3.095.54 4.75C11.602 13 10.813 14 9.5 14z',
    lamp: 'M9.5 13c-1.313 0-2.102-1-2.89-2.75-.745-1.655-1.056-3.784.54-4.75.713-.432 1.044-.5 2.35-.5s1.637.068 2.35.5c1.596.966 1.285 3.095.54 4.75C11.602 12 10.813 13 9.5 13z',
    filter: { x: 0, y: 0, width: 19, height: 20 },
  },
  {
    width: 67, height: 21,
    wire: 'M66 3S31.925 7 10 7',
    glow: 'M7.373 13.688c-1.114-.696-1.252-1.961-.993-3.863.245-1.798 1.109-3.768 2.974-3.742.835.011 1.151.13 2.258.821 1.108.692 1.352.925 1.729 1.67.841 1.665-.551 3.305-2.06 4.314-1.596 1.066-2.794 1.497-3.908.8z',
    lamp: 'M7.903 12.84c-1.114-.695-1.252-1.961-.993-3.863.245-1.798 1.109-3.768 2.974-3.742.835.011 1.151.13 2.258.821 1.108.692 1.352.925 1.729 1.67.84 1.665-.551 3.305-2.06 4.314-1.596 1.066-2.794 1.497-3.908.8z',
    filter: { x: 0.268, y: 0.082, width: 19.326, height: 19.945 },
  },
  {
    width: 67, height: 21,
    wire: 'M10 8s28.088 2.196 56 3.334',
    glow: 'M13.466 14.144c-1.006.845-2.252.585-3.981-.249-1.634-.789-3.241-2.22-2.64-3.985.269-.79.479-1.055 1.479-1.894 1-.84 1.297-1 2.122-1.128 1.844-.285 2.973 1.546 3.466 3.292.521 1.847.56 3.12-.446 3.964z',
    lamp: 'M12.823 13.378c-1.006.844-2.252.585-3.98-.25C7.207 12.34 5.6 10.91 6.201 9.145c.269-.79.479-1.055 1.48-1.894 1-.84 1.296-1 2.121-1.128 1.844-.285 2.974 1.546 3.466 3.292.522 1.847.56 3.12-.446 3.964z',
    filter: { x: 0.716, y: 0.859, width: 19.556, height: 19.805 },
  },
  {
    width: 66, height: 20,
    wire: 'M9 9.334c9.757.398 19.493.666 28 .666 10.49 0 19.512-.09 28-.313',
    glow: 'M14.517 7.485c.677 1.126.225 2.316-.869 3.893-1.034 1.491-2.699 2.855-4.35 1.985-.737-.39-.966-.638-1.638-1.758-.673-1.119-.785-1.437-.782-2.272.006-1.866 1.992-2.695 3.794-2.908 1.906-.226 3.169-.066 3.845 1.06z',
    lamp: 'M13.66 8c.676 1.126.225 2.316-.869 3.893-1.034 1.491-2.699 2.855-4.35 1.985-.737-.39-.966-.638-1.638-1.758-.673-1.119-.785-1.437-.782-2.272.006-1.866 1.991-2.695 3.793-2.908 1.906-.226 3.17-.066 3.846 1.06z',
    filter: { x: 0.878, y: 0.337, width: 19.958, height: 19.298 },
  },
  {
    width: 68, height: 21,
    wire: 'M67.5 7c-22.251 2.124-37.912 3.21-56 3.687',
    glow: 'M7.538 7.484c1.007-.845 2.253-.585 3.982.249 1.634.788 3.241 2.219 2.64 3.985-.27.79-.48 1.055-1.48 1.894-1 .84-1.297 1-2.121 1.128-1.844.285-2.974-1.546-3.467-3.292-.52-1.848-.56-3.12.446-3.964z',
    lamp: 'M8.181 8.25c1.006-.845 2.253-.585 3.981.249 1.635.788 3.242 2.219 2.64 3.985-.268.79-.478 1.055-1.479 1.894-1 .84-1.297 1-2.122 1.128-1.843.285-2.973-1.546-3.466-3.292-.52-1.847-.56-3.12.446-3.964z',
    filter: { x: 0.732, y: 0.965, width: 19.556, height: 19.805 },
  },
];

// Hangs from the board's bottom edge across the whole shelf; width is the shelf's scroll width
export function Garland({ width }: { width: number }) {
  // Several shelves can be on one page, so blur filter ids must be unique; useId has colons, url(#…) doesn't like them
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  // A short shelf still stretches to the screen width
  const segments = Math.ceil(Math.max(width, window.innerWidth) / SEGMENT_WIDTH) + 1;

  return (
    <div className="garland" aria-hidden="true">
      {Array.from({ length: segments }, (_, s) => (
        <div key={s} className="garland-segment">
          {LAMPS.map((l, i) => {
            const filterId = `garland-${uid}-${s}-${i}`;
            return (
              <svg key={i} className={`garland-item garland-item${i + 1}`} width={l.width} height={l.height} fill="none">
                <path d={l.wire} stroke="currentColor" />
                <g filter={`url(#${filterId})`}>
                  <path className="garland-lamp" d={l.glow} fill="currentColor" />
                </g>
                <path className="garland-lamp" d={l.lamp} fill="currentColor" />
                <defs>
                  <filter
                    id={filterId}
                    x={l.filter.x - GLOW_PAD}
                    y={l.filter.y - GLOW_PAD}
                    width={l.filter.width + GLOW_PAD * 2}
                    height={l.filter.height + GLOW_PAD * 2}
                    filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
                    <feGaussianBlur stdDeviation={GLOW_BLUR} />
                    <feComponentTransfer>
                      <feFuncA type="linear" slope={GLOW_STRENGTH} />
                    </feComponentTransfer>
                  </filter>
                </defs>
              </svg>
            );
          })}
        </div>
      ))}
    </div>
  );
}
