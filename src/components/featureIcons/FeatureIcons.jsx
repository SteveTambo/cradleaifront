// A small set of hand-drawn, single-style line icons for the "General" and
// "Nearby Places" sections of the single listing page.
//
// The old icons were individual PNGs (utility.png, pet.png, fee.png,
// size.png, school.png, bus.png, restaurant.png, ...) pulled from different
// clipart sources — different stroke weights, different color palettes,
// low-res raster at 100x100. These are plain inline SVGs instead:
// - one consistent stroke width / line style across every icon
// - crisp at any size (they're just markup, not a raster image)
// - colored via `currentColor`, so a single CSS rule controls all of them
//   (see the ".features svg" rule in singlePage.scss)

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export function UtilitiesIcon(props) {
  return (
    <svg {...base} {...props}>
      <polygon
        points="13,2 4,14 11,14 9,22 20,9 12,9 14,2"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function PetIcon(props) {
  return (
    <svg {...base} {...props}>
      <ellipse cx="12" cy="16" rx="5" ry="4" fill="currentColor" stroke="none" />
      <circle cx="5" cy="10" r="2" fill="currentColor" stroke="none" />
      <circle cx="9.5" cy="5.5" r="2" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="5.5" r="2" fill="currentColor" stroke="none" />
      <circle cx="19" cy="10" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IncomeIcon(props) {
  return (
    <svg {...base} {...props}>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="3" />
      <circle cx="5" cy="9" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="19" cy="15" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SizeIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 9V4h5" />
      <path d="M15 4h5v5" />
      <path d="M20 15v5h-5" />
      <path d="M9 20H4v-5" />
    </svg>
  );
}

export function BedIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M2 18v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4" />
      <path d="M2 15V8a1 1 0 0 1 1-1h6v5" />
      <path d="M2 18v3" />
      <path d="M22 18v3" />
    </svg>
  );
}

export function BathIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 12V6a2 2 0 0 1 3.5-1.3" />
      <path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2z" />
      <path d="M4 20v1" />
      <path d="M20 20v1" />
    </svg>
  );
}

export function SchoolIcon(props) {
  return (
    <svg {...base} {...props}>
      <path
        d="M12 3 2 8l10 5 10-5-10-5z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M6 11v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5" />
      <path d="M22 8v6" />
    </svg>
  );
}

export function BusIcon(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M3 11h18" />
      <path d="M6 7.2h4M14 7.2h4" />
      <circle cx="7" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="17" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function RestaurantIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M6 2v7a1.5 1.5 0 0 0 3 0V2" />
      <path d="M7.5 9v13" />
      <path d="M17 2c-1.7 0-3 2.1-3 4.8 0 2 .8 3.7 2 4.4v10.8" />
    </svg>
  );
}
