/**
 * The silver car, drawn. This is what a visitor sees first, and all that a
 * device without 3D, or a browser without scripts, ever sees of it: a long,
 * low, closed car at rest, nose to the left, mostly in shadow, read by its
 * highlights, with its rear door open and warm light inside.
 *
 * It is an original shape. It carries no maker's name, badge, mascot or
 * grille. The colours come from the stylesheet (ride.css, --car-*), so the
 * same drawing serves Night and Daybreak.
 */
export default function CarStill({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 1200 460" role="img" aria-label={label} className="car-still">
      <defs>
        <linearGradient id="car-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="car-top" />
          <stop offset="0.42" className="car-mid" />
          <stop offset="1" className="car-low" />
        </linearGradient>
        <linearGradient id="car-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" className="car-edge" stopOpacity="0" />
          <stop offset="0.18" className="car-edge" stopOpacity="0.9" />
          <stop offset="0.62" className="car-edge" stopOpacity="0.55" />
          <stop offset="1" className="car-edge" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="car-cabin" cx="0.42" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fff3dc" />
          <stop offset="0.45" className="car-amber" />
          <stop offset="1" className="car-amber-deep" />
        </radialGradient>
        <radialGradient id="car-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" className="car-under" stopOpacity="0.9" />
          <stop offset="1" className="car-under" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="car-beam" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#fff1d6" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff1d6" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Its shadow on the road. */}
      <ellipse cx="620" cy="402" rx="560" ry="20" fill="url(#car-shadow)" />

      {/* The lamp's light, ahead of it. */}
      <path className="car-lamp-beam" d="M96 300 L-140 250 L-140 392 L96 318 Z" fill="url(#car-beam)" />

      {/* The far wheels, in shadow. */}
      <circle className="car-tyre" cx="300" cy="338" r="62" opacity="0.7" />

      {/* The body: one long line from the prow, over a low roof, into a tapering tail. */}
      <path
        className="car-body"
        fill="url(#car-body)"
        d="M92 372 C84 352 80 322 82 296 C84 276 88 266 96 262 C220 252 420 244 566 240 C606 214 648 182 700 174 C760 165 820 165 872 172 C960 186 1060 232 1128 286 C1150 304 1160 322 1158 344 C1157 358 1152 368 1146 372 L1016 372 L1016 352 C990 300 904 300 878 352 L878 372 L356 372 C356 286 196 286 196 372 Z"
      />

      {/* The glass, and the lit cabin behind it. */}
      <path className="car-glass" d="M596 240 C634 212 668 190 704 184 L752 180 L752 240 Z" />
      <path className="car-glass" d="M906 182 C962 194 1016 220 1056 250 L906 250 Z" />

      {/* The rear door stands open, hinged at its back edge: the doorway, and the door's own inner face. */}
      <path d="M764 178 C806 172 850 173 892 180 L892 366 L764 366 Z" fill="url(#car-cabin)" />
      <path className="car-seat" d="M790 366 L790 300 C790 268 812 250 846 250 L892 250 L892 366 Z" />
      <path className="car-door" d="M892 180 L930 196 L930 384 L892 366 Z" />

      {/* Highlights: the night shows the car by its edges. */}
      <path
        d="M96 262 C220 252 420 244 566 240 C606 214 648 182 700 174 C760 165 820 165 872 172 C960 186 1060 232 1128 286"
        fill="none"
        stroke="url(#car-sheen)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M120 300 C320 288 560 282 760 282" fill="none" stroke="url(#car-sheen)" strokeWidth="1.2" opacity="0.6" />
      <path d="M930 286 C1000 290 1070 300 1130 318" fill="none" stroke="url(#car-sheen)" strokeWidth="1.2" opacity="0.5" />

      {/* The near wheel in its arch. The rear wheel is under the body's long skirt, and only its foot shows. */}
      <circle className="car-tyre" cx="276" cy="338" r="62" />
      <circle className="car-disc" cx="276" cy="338" r="40" />
      <circle className="car-hub" cx="276" cy="338" r="7" />
      <path className="car-tyre" d="M892 372 A62 62 0 0 0 1002 372 Z" />

      {/* The lamp, and the small star on the prow. */}
      <ellipse className="car-lamp" cx="98" cy="304" rx="7" ry="13" />
      <path
        className="car-star"
        d="M96 232 l2.6 8.4 8.4 2.6 -8.4 2.6 -2.6 8.4 -2.6 -8.4 -8.4 -2.6 8.4 -2.6 Z M96 236 l5 4 -5 9 -5 -9 Z"
      />
    </svg>
  );
}
