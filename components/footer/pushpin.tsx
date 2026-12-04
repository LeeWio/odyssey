const pinColor = "var(--accent)";
const pinEdge = "color-mix(in srgb, var(--accent), var(--black) 42%)";
const pinHighlight = "color-mix(in srgb, var(--accent), var(--white) 62%)";

export function Pushpin({ id }: { id: string }) {
  const barrel = `url(#${id}-barrel)`;
  const dome = `url(#${id}-dome)`;
  const blur = `url(#${id}-shine)`;

  return (
    <svg aria-hidden="true" viewBox="0 0 100 200" className="size-full overflow-visible">
      <defs>
        <linearGradient id={`${id}-barrel`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={pinEdge} />
          <stop offset=".24" stopColor={pinColor} />
          <stop offset=".4" stopColor={pinHighlight} />
          <stop offset=".58" stopColor={pinColor} />
          <stop offset="1" stopColor="color-mix(in srgb, var(--accent), var(--black) 66%)" />
        </linearGradient>
        <radialGradient id={`${id}-dome`} cx=".38" cy=".3" r=".8">
          <stop offset="0" stopColor={pinHighlight} />
          <stop offset=".55" stopColor={pinColor} />
          <stop offset="1" stopColor={pinEdge} />
        </radialGradient>
        <linearGradient id={`${id}-needle`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="color-mix(in oklab, var(--eclipse), var(--snow) 35%)" />
          <stop offset=".4" stopColor="var(--snow)" />
          <stop offset=".7" stopColor="color-mix(in oklab, var(--eclipse), var(--snow) 65%)" />
          <stop offset="1" stopColor="color-mix(in oklab, var(--eclipse), var(--snow) 25%)" />
        </linearGradient>
        <filter id={`${id}-shine`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <path d="M48.3 112h3.4l-.7 76-1 4-1-4z" fill={`url(#${id}-needle)`} />
      <ellipse cx="50" cy="191.5" rx="3.2" ry="1.1" fill="var(--black)" opacity=".35" />
      <path d="M28 103v6.5a22 7 0 0 0 44 0V103z" fill={barrel} />
      <ellipse cx="50" cy="103" rx="22" ry="7" fill={dome} />
      <path
        d="M41.5 38c1.6 16 4.6 26 3 36-1.8 10-13 19-14.6 29h40.2c-1.6-10-12.8-19-14.6-29-1.6-10 1.4-20 3-36z"
        fill={barrel}
      />
      <path d="M16 22v14a34 13 0 0 0 68 0V22z" fill={barrel} />
      <ellipse cx="50" cy="22" rx="34" ry="13" fill={dome} />
      <ellipse
        cx="50"
        cy="22"
        rx="33"
        ry="12.3"
        fill="none"
        stroke="var(--white)"
        strokeOpacity=".28"
        strokeWidth=".8"
      />
      <ellipse cx="37" cy="17.5" rx="12" ry="4" fill="var(--white)" opacity=".7" filter={blur} />
      <path
        d="M22 38c4 4.5 9.5 6.4 15 7"
        stroke="var(--white)"
        strokeOpacity=".35"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        filter={blur}
      />
      <path
        d="M45 50c.8 8 1.6 14 .8 22"
        stroke="var(--white)"
        strokeOpacity=".45"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
