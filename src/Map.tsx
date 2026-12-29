import { useEffect, useState } from "react";
import { colors, type City } from "./maps";
export function Preview({ city: c }: { city: City }) {
  return (
    <svg
      viewBox="0 0 1000 700"
      style={{ background: "var(--paper)", width: "100%" }}
    >
      {c.water.map((w, i) => {
        const color =
          w.kind === "tierra"
            ? "var(--paper)"
            : w.kind === "zona"
              ? "#86dfad"
              : w.kind === "barrera"
                ? "#aaa"
                : "var(--water)";
        return (
          <polyline
            key={i}
            points={w.points.map((p) => p.x + "," + p.y).join(" ")}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth={w.width}
            stroke={color}
            fill={w.width ? "none" : color}
          />
        );
      })}
      {c.fixed.map((l, i) => (
        <polyline
          key={i}
          points={l.map((j) => c.initial[j].x + "," + c.initial[j].y).join(" ")}
          strokeWidth={10}
          stroke={c.palette[i]}
          fill="none"
        />
      ))}
      {c.initial.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r="14" fill="var(--ink)" />
      ))}
    </svg>
  );
}
const paths = [
  "M-50 398H128Q150 398 165 383L285 263Q300 248 300 226V-50",
  "M-60 802H88Q110 802 126 786L359 553Q375 537 375 515V179Q375 157 391 141L590 -58",
  "M-60 114H107Q130 114 146 130L246 230Q262 246 285 246H428Q450 246 466 230L555 141Q571 125 593 125H810Q832 125 848 141L955 248Q971 264 993 264H1270Q1292 264 1308 280L1500 472",
  "M1090 -50V108Q1090 130 1106 146L1225 265Q1241 281 1241 303V486Q1241 508 1225 524L983 766Q967 782 967 804V960",
  "M-50 494H174Q196 494 212 510L410 708Q426 724 448 724H578Q600 724 616 740L825 949",
  "M780 -40L945 125Q961 141 983 141H1500",
  "M1500 622H1362Q1340 622 1324 638L995 967",
  "M1000 960V685Q1000 663 1016 647L1080 583Q1096 567 1118 567H1335Q1357 567 1373 551L1490 434",
  "M165 960V682Q165 660 181 644L240 585Q256 569 256 547V294Q256 272 272 256L300 228",
];
// Decorative network anchored at the edges of the title screen.
const nodes = [
  [72, 398, 0],
  [183, 365, 2],
  [300, 87, 0],
  [300, 177, 1],
  [375, 246, 3],
  [375, 452, 0],
  [375, 330, 1],
  [375, 514, 2],
  [309, 603, 3],
  [165, 747, 3],
  [45, 802, 0],
  [83, 114, 1],
  [198, 182, 0],
  [281, 246, 3],
  [493, 203, 2],
  [700, 125, 0],
  [884, 177, 1],
  [1015, 264, 0],
  [1090, 60, 2],
  [1106, 146, 3],
  [1225, 265, 3],
  [1241, 387, 1],
  [1241, 480, 0],
  [1182, 567, 3],
  [1060, 689, 2],
  [967, 845, 0],
  [99, 494, 0],
  [256, 554, 3],
  [471, 724, 1],
  [580, 724, 0],
  [673, 797, 2],
  [904, 84, 0],
  [1310, 141, 1],
  [1394, 366, 0],
  [1397, 622, 2],
  [1240, 722, 0],
  [1114, 848, 1],
  [1000, 712, 0],
  [1350, 565, 0],
  [165, 685, 0],
  [256, 461, 2],
  [256, 320, 0],
];
export function Cover({ animate }: { animate: boolean }) {
  const [ratio, set] = useState(innerWidth / innerHeight);
  useEffect(() => {
    const on = () => set(innerWidth / innerHeight);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const mobile = ratio < 1,
    scale = mobile ? 0.51 : Math.min(1, ratio / 1.6);
  const w = mobile ? 900 : 1440,
    h = mobile ? 1440 : 900;
  const ids = [0, 1, 2, 0, 3, 1, 2, 1, 2];
  return (
    <svg
      className="cover"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <g transform={mobile ? "translate(900 0) rotate(90)" : ""}>
        <path
          fill="none"
          stroke="var(--water)"
          strokeWidth="65"
          strokeLinejoin="round"
          d="M-50 243H100L165 308V505L355 695H555L820 960M845 -60L940 35H1190L1345 190V410L1500 565"
        />
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            stroke={colors[ids[i]]}
            strokeWidth={mobile ? 14 : 11}
            fill="none"
          />
        ))}
        {paths.map((d, i) => (
          <g key={i} visibility={animate ? "visible" : "hidden"}>
            <rect
              x="-29"
              y="-10"
              width="58"
              height="20"
              rx="5"
              fill={colors[ids[i]]}
              stroke="var(--paper)"
              strokeWidth="2"
            />
            {[-17, -6, 5, 16].map((x) => (
              <circle key={x} cx={x} r="3" fill="white" />
            ))}
            <animateMotion
              path={d}
              rotate="auto"
              dur={13 + i * 2 + "s"}
              begin={-3 - i * 2.7 + "s"}
              repeatCount="indefinite"
            />
          </g>
        ))}
        {nodes.map(([x, y, k], i) => (
          <g
            key={i}
            transform={`translate(${x} ${y}) scale(${mobile ? 1.12 : (scale * 1.6) / ratio} ${mobile ? (1.12 * 0.625) / ratio : scale})`}
            stroke="var(--ink)"
            strokeWidth="5.5"
            strokeLinejoin="round"
            fill="var(--paper)"
          >
            {k === 1 ? (
              <path d="M0 -16L16 13H-16Z" />
            ) : k === 2 ? (
              <rect x="-13" y="-13" width="26" height="26" rx="2" />
            ) : (
              <circle r={k === 3 ? 19 : 14} />
            )}
            {k === 3 && <circle r="10" strokeWidth="3" />}
          </g>
        ))}
      </g>
    </svg>
  );
}
