export default function Sky() {
  return (
    <svg
      className="sky"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#06192f" />
          <stop offset=".52" stopColor="#174666" />
          <stop offset=".78" stopColor="#658f9e" />
          <stop offset="1" stopColor="#ffba85" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#ffd2a3" stopOpacity=".78" />
          <stop offset="1" stopColor="#f9aa82" stopOpacity="0" />
        </radialGradient>
        <pattern
          id="lights"
          width="47"
          height="31"
          patternUnits="userSpaceOnUse"
        >
          <path
            stroke="#ffce93"
            opacity=".6"
            strokeWidth="3"
            d="M3 5h4m15 11h3M35 3h4"
          />
          <path
            stroke="#95b9cc"
            opacity=".4"
            strokeWidth="3"
            d="M14 5h4M3 25h3m22 0h3"
          />
        </pattern>
        <g id="spire">
          <path d="M-15 0L-9-112 -2-165 0-189 3-165 9-112 15 0Z" />
          <circle cy="-166" r="5" />
          <path
            stroke="#7e999e"
            strokeWidth="2"
            d="M0-144V-45m-5-42v38m10-38v38"
          />
        </g>
      </defs>
      <path fill="url(#sky)" d="M0 0H1600V900H0Z" />
      <ellipse cx="1130" cy="710" rx="770" ry="310" fill="url(#glow)" />
      {Array.from({ length: 95 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 703) % 1600}
          cy={(i * i * 73) % 480}
          r={(i % 4) * 0.35 + 0.2}
          opacity=".42"
          fill="white"
        />
      ))}
      <circle cx="1275" cy="540" r="61" fill="#ffdfb2" />
      <path
        fill="#355974"
        d="M0 442L340 548 510 521 850 590 1000 570 1200 615 1420 572 1600 611V900H0"
      />
      {[0, 1, 2].map((j) => (
        <g key={j} fill={["#284761", "#17364f", "#0a2238"][j]}>
          {Array.from({ length: 66 }, (_, i) => {
            const h = (i * i * 79 + j * i * 31) % 82;
            return (
              <g
                key={i}
                transform={
                  "translate(" + i * 25 + "," + (669 + 68 * j - h) + ")"
                }
              >
                <rect width="32" height="300" />
                <rect x="4" y="-8" width="14" height="9" />
                <rect
                  width="29"
                  height="200"
                  fill="url(#lights)"
                  opacity=".58"
                />
              </g>
            );
          })}
          {j === 0 && (
            <>
              <path d="M737 650Q735 480 772 473Q810 480 810 650Z" />
              <path
                fill="url(#lights)"
                d="M737 650Q735 480 772 473Q810 480 810 650Z"
              />
              <g transform="translate(1070 665)">
                <path d="M-110 0L-89-68 -54-60 0-176 58-60 88-65 110 0" />
                {[-84, -58, -29, 0, 29, 58, 84].map((x, i) => (
                  <use
                    key={x}
                    href="#spire"
                    transform={
                      "translate(" +
                      x +
                      " 0) scale(1 " +
                      [0.94, 1.08, 0.87, 1.4, 0.87, 1.08, 0.94][i] +
                      ")"
                    }
                  />
                ))}
                <path
                  stroke="currentColor"
                  strokeWidth="4"
                  d="M0-280v26m-10-17h20"
                />
              </g>
              <path d="M1390 670Q1460 617 1480 507L1490 670Z" />
            </>
          )}
        </g>
      ))}
      <path fill="#061527" opacity=".46" d="M0 0H1600V900H0Z" />
    </svg>
  );
}
