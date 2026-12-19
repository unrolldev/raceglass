import { letters, type Model, type State } from "./model.ts";

function Ticket({
  x,
  y,
  angle,
  color,
  id,
  title,
  caption,
  dim = false,
}: {
  x: number;
  y: number;
  angle: number;
  color: string;
  id: string;
  title: string;
  caption: string;
  dim?: boolean;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${angle} 83 39)`}
      opacity={dim ? 0.45 : 1}
    >
      <path
        d="M10 0H156Q166 0 166 10V32A7 7 0 0 0 166 46V68Q166 78 156 78H10Q0 78 0 68V46A7 7 0 0 0 0 32V10Q0 0 10 0"
        fill={color}
        stroke="white"
        strokeWidth="2.5"
      />
      <path
        d="M120 2V76"
        stroke="#fff"
        opacity=".8"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <g fill="#fff">
        <text x="18" y="24" fontSize="10" letterSpacing="2" fontWeight="800">
          {caption}
        </text>
        <text
          x="16"
          y="57"
          fontSize={title.length > 5 ? 21 : 30}
          letterSpacing="-.8"
          fontWeight="800"
        >
          {title}
        </text>
        <circle cx="97" cy="47" r="11" opacity=".23" />
        <text x="97" y="51" textAnchor="middle" fontSize="12" fontWeight="800">
          {id}
        </text>
        {[1, 3, 7, 9, 13, 16, 20, 25, 27, 30, 34, 37, 42, 45, 48, 53].map(
          (n, i) => (
            <rect
              key={n}
              x="132"
              y={11 + n}
              width="22"
              height={[1, 2.4, 1.3, 1][i % 4]}
            />
          ),
        )}
      </g>
    </g>
  );
}
export function Artwork({
  model,
  s,
  bad,
  done,
}: {
  model: Model;
  s: State;
  bad: boolean;
  done: boolean;
}) {
  const sold = s.accepted.flatMap((ok, i) => (ok ? [i] : []));
  const colors = ["#326af5", "#9053ed", "#087f84", "#bb6825"];
  const items = sold.length ? sold : [0, 1];
  function props(i: number) {
    return {
      id: letters[i],
      title: model.scenario === 0 ? "12A" : String(model.wants[i]),
      caption: ["SEAT", "ITEMS", "CREDITS", "UNITS"][model.scenario],
      color: colors[i],
      dim: !s.accepted[i],
    };
  }
  return (
    <svg className="art" viewBox="0 0 340 166" aria-hidden="true">
      <defs>
        <filter id="shadow" x="-35%" width="180%" y="-50%" height="230%">
          <feDropShadow
            dx="0"
            dy="6"
            stdDeviation="6"
            floodColor="#25396b"
            floodOpacity=".17"
          />
        </filter>
      </defs>
      <g filter="url(#shadow)">
        {items.length > 1 && (
          <Ticket x={55} y={28} angle={-12} {...props(items[0])} />
        )}
        <Ticket
          x={items.length > 1 ? 119 : 84}
          y={items.length > 1 ? 59 : 43}
          angle={items.length > 1 ? 10 : -7}
          {...props(items.at(-1)!)}
        />
      </g>
      {bad ? (
        <path
          d="M248 35l8-15m3 25 16-6m-40-7-2-10"
          stroke="#fa614e"
          strokeWidth="4"
          strokeLinecap="round"
        />
      ) : (
        done && (
          <g>
            <circle
              cx="247"
              cy="103"
              r="19"
              fill="#109968"
              stroke="white"
              strokeWidth="3"
            />
            <path
              d="M238 103l6 6 11-13"
              stroke="white"
              fill="none"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )
      )}
    </svg>
  );
}
