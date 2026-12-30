import { cn } from "@/lib/utils";

/**
 * Where the person is in the flow, told by the table:
 * - open: documents on the table, a seat waiting for the visitor
 * - mail: the next step is a letter
 * - joining: the seat is being taken
 * - empty: nothing here (broken link, missing page, failed check)
 * - seated: the person has a seat
 */
export type TableScene = "open" | "mail" | "joining" | "empty" | "seated";

type RoundTableProps = {
  scene: TableScene;
  /** What is behind the table: the tinted panel or the page itself. */
  surface?: "panel" | "page";
  /** Shown on the visitor's seat when seated. */
  name?: string;
  className?: string;
};

const CENTER = 250;
const TABLE_RADIUS = 162;
const SEAT_RADIUS = 205;
const SEAT_HALF_ANGLE = 11;
const SEAT_NAME_MAX = 9;

const EXPERT_SEATS = [
  { label: "CEO", angle: -148, className: "stroke-expert-ceo" },
  { label: "CMO", angle: -90, className: "stroke-expert-cmo" },
  { label: "CTO", angle: -32, className: "stroke-expert-cto" },
];

const SHEETS = [
  { title: "Budget", transform: "translate(188 238) rotate(-9)", lines: [56, 40, 50] },
  { title: "Roadmap", transform: "translate(312 232) rotate(8)", lines: [60, 48, 34] },
  { title: "Campaign", transform: "translate(251 272) rotate(-1)", lines: [52, 60, 40] },
];

function pointAt(angle: number) {
  const radians = (angle * Math.PI) / 180;

  return {
    x: Number((CENTER + SEAT_RADIUS * Math.cos(radians)).toFixed(1)),
    y: Number((CENTER + SEAT_RADIUS * Math.sin(radians)).toFixed(1)),
  };
}

/** An arc parallel to the table edge; drawn with a thick round stroke, it becomes a seat. */
function seatPath(angle: number) {
  const start = pointAt(angle - SEAT_HALF_ANGLE);
  const end = pointAt(angle + SEAT_HALF_ANGLE);

  return `M${start.x} ${start.y}A${SEAT_RADIUS} ${SEAT_RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

function SeatLabel({
  angle,
  className,
  children,
}: {
  angle: number;
  className: string;
  children: string;
}) {
  const { x, y } = pointAt(angle);

  return (
    <text
      data-seat
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      className={cn("text-[20px] font-bold", className)}
    >
      {children}
    </text>
  );
}

function shorten(name: string) {
  const letters = [...name.trim()];

  return letters.length > SEAT_NAME_MAX
    ? `${letters.slice(0, SEAT_NAME_MAX - 1).join("")}…`
    : letters.join("");
}

function VisitorSeat({ scene, surface, name }: Omit<RoundTableProps, "className">) {
  const path = seatPath(90);

  if (scene === "seated") {
    return (
      <g className="motion-safe:animate-take-seat">
        <path d={path} strokeWidth="58" strokeLinecap="round" className="stroke-primary" />
        <SeatLabel angle={90} className="fill-primary-foreground">
          {shorten(name ?? "") || "You"}
        </SeatLabel>
      </g>
    );
  }

  return (
    <g>
      {/* Two strokes make the outline of an empty seat. */}
      <path d={path} strokeWidth="59" strokeLinecap="round" className="stroke-primary" />
      <path
        d={path}
        strokeWidth="54"
        strokeLinecap="round"
        className={cn(
          surface === "page" ? "stroke-background" : "stroke-secondary",
          scene === "joining" && "stroke-powder-blue",
        )}
      />
      <SeatLabel angle={90} className="fill-foreground">
        You
      </SeatLabel>
    </g>
  );
}

function Sheets() {
  return SHEETS.map((sheet) => (
    <g key={sheet.title} transform={sheet.transform}>
      <rect
        x="-44"
        y="-54"
        width="88"
        height="108"
        rx="5"
        strokeWidth="1.5"
        className="fill-card stroke-pale-sky"
      />
      <text x="-32" y="-31" className="fill-foreground text-[13.5px] font-bold">
        {sheet.title}
      </text>
      {sheet.lines.map((width, index) => (
        <rect
          key={width}
          x="-32"
          y={-14 + index * 14}
          width={width}
          height="5"
          rx="2.5"
          className="fill-alice-blue"
        />
      ))}
    </g>
  ));
}

function Letter() {
  return (
    <g
      transform="translate(250 250) rotate(-4)"
      strokeWidth="2"
      strokeLinejoin="round"
      className="stroke-powder-blue"
    >
      <rect x="-84" y="-56" width="168" height="112" rx="8" className="fill-card" />
      <path d="M-82 -50L-8 12Q0 18 8 12L82 -50" className="fill-muted" />
      <path d="M-81 51L-26 0M81 51L26 0" />
    </g>
  );
}

/** Decorative: the page text always says the same thing in words. */
export function RoundTable({ scene, surface = "panel", name, className }: RoundTableProps) {
  return (
    <svg viewBox="0 0 500 500" fill="none" aria-hidden="true" className={className}>
      <circle
        cx={CENTER}
        cy={CENTER}
        r={TABLE_RADIUS}
        className={surface === "page" ? "fill-muted" : "fill-background"}
      />
      {EXPERT_SEATS.map((seat) => (
        <g key={seat.label}>
          <path
            d={seatPath(seat.angle)}
            strokeWidth="58"
            strokeLinecap="round"
            className={seat.className}
          />
          <SeatLabel angle={seat.angle} className="fill-foreground">
            {seat.label}
          </SeatLabel>
        </g>
      ))}
      <VisitorSeat scene={scene} surface={surface} name={name} />
      {scene === "mail" ? <Letter /> : null}
      {scene === "open" || scene === "joining" || scene === "seated" ? <Sheets /> : null}
    </svg>
  );
}
