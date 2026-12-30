import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { Expert } from "./chat-api";

/** Short names that fit on the chairs. Screen readers get the full one. */
const CHAIR_LABELS: Record<string, string> = {
  "sales-director": "Sales",
  "customer-success-director": "Success",
  "customer-hero-director": "Hero",
};

const CHAIRS = 9;
/** On large screens two chairs go on each side, and the others along the top. */
const SIDE_CHAIRS = 2;
const TOP_CHAIRS = CHAIRS - 2 * SIDE_CHAIRS;

type Side = "left" | "top" | "right";

const at = (x: string, y: string) => ({ "--x": x, "--y": y }) as CSSProperties;

/** Clockwise from the person's left, so the arrow keys walk around the table. */
function placeOf(index: number): { side: Side; style: CSSProperties } {
  if (index < SIDE_CHAIRS) {
    return { side: "left", style: at("0.5rem", index === 0 ? "13rem" : "6.5rem") };
  }
  if (index < SIDE_CHAIRS + TOP_CHAIRS) {
    const slot = (index - SIDE_CHAIRS + 0.5) / TOP_CHAIRS;
    return { side: "top", style: at(`calc(7rem + (100% - 14rem) * ${slot} - 3.5rem)`, "0rem") };
  }
  return {
    side: "right",
    style: at("calc(100% - 7rem)", index === CHAIRS - 1 ? "13rem" : "6.5rem"),
  };
}

/** The flat edge faces the table; away from it until chosen, then the two become one shape. */
const SHAPES: Record<Side, string> = {
  top: "",
  left: "lg:h-24 lg:w-26 lg:rounded-none lg:rounded-l-2xl lg:translate-y-0 lg:-translate-x-2",
  right: "lg:h-24 lg:w-26 lg:rounded-none lg:rounded-r-2xl lg:translate-y-0 lg:translate-x-2",
};

type ExpertTableProps = {
  /** Without experts yet, the chairs are drawn empty and nothing moves when they arrive. */
  experts: Expert[] | undefined;
  expertId: string | undefined;
  onChoose: (id: string) => void;
  /** What lies on the table. */
  children: ReactNode;
};

/**
 * The table where the person sits with the nine experts. Choosing a chair chooses who answers, and
 * the table takes that expert's color. On small screens the chairs form a row that scrolls.
 */
export function ExpertTable({ experts, expertId, onChoose, children }: ExpertTableProps) {
  const rowRef = useRef<HTMLFieldSetElement>(null);
  const color = experts?.find(({ id }) => id === expertId)?.color ?? "muted";

  useEffect(() => {
    // The expert can also be chosen in the bar, when its chair is out of the row's view.
    const row = rowRef.current;
    const chair = row?.querySelector("input:checked")?.parentElement;
    if (row && chair) row.scrollLeft = chair.offsetLeft - (row.clientWidth - chair.clientWidth) / 2;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the chair is read from the page
  }, [expertId, experts]);

  return (
    <div
      style={{ "--tint": `var(--${color})` } as CSSProperties}
      className="relative flex flex-1 flex-col motion-safe:animate-take-seat"
    >
      <fieldset
        ref={rowRef}
        className="relative -mx-5 flex min-w-0 shrink-0 [scrollbar-width:none] gap-2 overflow-x-auto px-9 pt-3 sm:mx-0 sm:justify-between sm:px-6 lg:pointer-events-none lg:absolute lg:inset-0 lg:block lg:overflow-visible lg:p-0"
      >
        <legend className="sr-only">Who takes your question</legend>
        {experts
          ? experts.map(({ id, name, color: chairColor }, index) => {
              const { side, style } = placeOf(index);
              return (
                <label
                  key={id}
                  title={name}
                  style={{ ...style, backgroundColor: `var(--${chairColor})` }}
                  className={cn(
                    CHAIR,
                    SHAPES[side],
                    "cursor-pointer has-checked:translate-0 has-checked:font-bold has-focus-visible:z-10 has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset",
                    side === "top" && "hover:-translate-y-1",
                    side === "left" &&
                      "hover:-translate-y-1 lg:hover:translate-y-0 lg:hover:-translate-x-1",
                    side === "right" &&
                      "hover:-translate-y-1 lg:hover:translate-x-1 lg:hover:translate-y-0",
                  )}
                >
                  <input
                    type="radio"
                    name="chair"
                    value={id}
                    checked={id === expertId}
                    aria-label={name}
                    onChange={() => onChoose(id)}
                    className="absolute inset-0 cursor-pointer appearance-none opacity-0"
                  />
                  <span aria-hidden="true">{CHAIR_LABELS[id] ?? name}</span>
                </label>
              );
            })
          : Array.from({ length: CHAIRS }, (_, index) => {
              const { side, style } = placeOf(index);
              return (
                <span
                  key={style["--y" as keyof CSSProperties] + String(index)}
                  aria-hidden="true"
                  style={style}
                  className={cn(CHAIR, SHAPES[side], "bg-muted")}
                />
              );
            })}
      </fieldset>
      {/* It runs under the bar, which is the person's own place at the table. */}
      <div className="-mx-5 -mb-6 flex-1 bg-(--tint) px-5 pt-8 pb-28 transition-colors duration-200 ease-out motion-reduce:transition-none sm:mx-0 sm:rounded-3xl sm:px-10 lg:mx-28 lg:mt-14 lg:min-h-96 lg:pt-10">
        {children}
      </div>
    </div>
  );
}

const CHAIR =
  "relative grid h-12 min-w-19 shrink-0 -translate-y-2 place-items-center rounded-t-2xl text-[0.9375rem] font-semibold transition-transform duration-200 ease-out motion-reduce:transition-none sm:min-w-0 sm:flex-1 sm:text-sm md:text-[0.9375rem] lg:pointer-events-auto lg:absolute lg:top-(--y) lg:left-(--x) lg:h-14 lg:w-28 lg:text-base";
