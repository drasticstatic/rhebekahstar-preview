/**
 * The silver car, drawn. A side elevation, the way coachbuilders drew a body
 * for a client: long bonnet, upright nose, a closed cabin with a rear door
 * hinged at the back, standing open, and warm light coming out.
 *
 * It is an original drawing. It carries no maker's name, badge, mascot or
 * grille: a small eight-point star stands on the bonnet instead.
 *
 * This is what every visitor sees first, and all that a phone, a slow
 * connection or a browser without 3D or scripts ever needs. It is drawn
 * facing right and then turned to face left, because in New Zealand a car
 * that stops for you at the roadside is facing to your left.
 *
 * Its colours come from the stylesheet (the --car-* values in ride.css), so
 * it is lit for Night or for Daybreak, and its lamps follow the lights switch.
 */
export default function CarStill({ label }: { label: string }) {
  return (
    <svg className="car-still" viewBox="0 0 1000 420" role="img" aria-label={label} preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="cs-paint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="cs-p0" />
          <stop offset="0.2" className="cs-p1" />
          <stop offset="0.5" className="cs-p2" />
          <stop offset="0.78" className="cs-p3" />
          <stop offset="1" className="cs-p4" />
        </linearGradient>
        <linearGradient id="cs-wing" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="cs-p0" />
          <stop offset="0.35" className="cs-p2" />
          <stop offset="1" className="cs-p4" />
        </linearGradient>
        <linearGradient id="cs-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#aeb5c6" />
          <stop offset="0.55" stopColor="#4d5368" />
          <stop offset="1" stopColor="#dfe3ec" />
        </linearGradient>
        <radialGradient id="cs-disc" cx="0.38" cy="0.32" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#c4cad8" />
          <stop offset="0.7" stopColor="#6c7288" />
          <stop offset="1" stopColor="#262a3b" />
        </radialGradient>
        <linearGradient id="cs-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="cs-g0" />
          <stop offset="1" className="cs-g1" />
        </linearGradient>
        <radialGradient id="cs-cabin" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0" stopColor="#fff1d0" />
          <stop offset="0.4" stopColor="#f3b872" />
          <stop offset="1" stopColor="#8a4a2a" />
        </radialGradient>
        <linearGradient id="cs-trim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f6d7a4" />
          <stop offset="1" stopColor="#a9683c" />
        </linearGradient>
        <linearGradient id="cs-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff6b87" stopOpacity="0" />
          <stop offset="0.12" stopColor="#ff6b87" />
          <stop offset="0.3" stopColor="#ffb454" />
          <stop offset="0.46" stopColor="#f6ef7a" />
          <stop offset="0.62" stopColor="#62e3a4" />
          <stop offset="0.78" stopColor="#5cc8ff" />
          <stop offset="0.92" stopColor="#b391ff" />
          <stop offset="1" stopColor="#b391ff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cs-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff3d6" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="cs-pool" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f3b872" stopOpacity="0.75" />
          <stop offset="1" stopColor="#f3b872" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cs-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.6" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <filter id="cs-soft" x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <clipPath id="cs-body-clip">
          <path d="M86 300 80 262C78 226 92 186 128 158 150 138 168 118 196 108 240 94 300 88 380 88L520 90C556 92 580 100 596 114L640 176C700 178 820 184 900 192L928 194 934 204 936 292 920 300Z" />
        </clipPath>
      </defs>

      <g transform="translate(1000 0) scale(-1 1)">
        {/* The ground under it: its shadow, and the pool of light below the open door. */}
        <ellipse cx="500" cy="346" rx="470" ry="16" fill="url(#cs-shadow)" />
        <ellipse className="cs-pool" cx="372" cy="350" rx="170" ry="24" fill="url(#cs-pool)" filter="url(#cs-soft)" />

        {/* The lamps' light on the road ahead. */}
        <path className="cs-beam" d="M922 234 1130 150 1130 344 922 252Z" fill="url(#cs-beam)" filter="url(#cs-soft)" />

        {/* The body: boot, roof, windscreen, the long bonnet, the upright nose. */}
        <path
          d="M86 300 80 262C78 226 92 186 128 158 150 138 168 118 196 108 240 94 300 88 380 88L520 90C556 92 580 100 596 114L640 176C700 178 820 184 900 192L928 194 934 204 936 292 920 300Z"
          fill="url(#cs-paint)"
        />
        <g clipPath="url(#cs-body-clip)">
          {/* Starlight along the shoulder, broken into colour. */}
          <rect className="cs-sheen" x="90" y="176" width="840" height="5" fill="url(#cs-sheen)" />
          <rect x="90" y="181" width="850" height="14" fill="#ffffff" opacity="0.2" />
          {/* The dark of the ground, thrown back up the lower panels. */}
          <rect x="60" y="262" width="900" height="44" className="cs-under" />
        </g>

        {/* The cabin's glass. */}
        <path d="M152 168C164 142 184 124 210 116L288 104 288 168Z" fill="url(#cs-glass)" />
        <path d="M440 100 548 101C568 102 580 108 588 120L614 168 440 168Z" fill="url(#cs-glass)" />
        <path d="M600 122 636 174 626 174 592 126Z" fill="url(#cs-glass)" opacity="0.8" />
        <path d="M460 104 520 104 470 164 440 164 440 130Z" fill="#fff" opacity="0.07" />

        {/* The rear door stands open: the way in, lit from inside. */}
        <g className="cs-door">
          <path d="M300 100 432 98 432 300 300 300Z" fill="url(#cs-cabin)" />
          <path d="M300 300 300 190C318 186 336 194 340 214L344 300Z" fill="#3a2118" opacity="0.72" />
          <path d="M340 300C342 268 356 258 384 258L432 258 432 300Z" fill="#4b2a1c" opacity="0.6" />
          {/* The door itself, swung back on its rear hinge, seen almost edge-on with its lit inside showing. */}
          <path d="M300 96 300 304 262 312 262 88Z" fill="url(#cs-trim)" />
          <path d="M294 106 294 170 268 172 268 100Z" fill="#fff1d0" opacity="0.5" />
          <path d="M262 88 262 312 256 312 256 88Z" fill="url(#cs-chrome)" />
          <path d="M270 214h18" stroke="#fff6e0" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Bright lines: the belt, the pillars, the bonnet's hinge and louvres. */}
        <path d="M130 172 640 176" stroke="url(#cs-chrome)" strokeWidth="2.4" fill="none" />
        <path d="M640 176 936 196" className="cs-line" strokeWidth="1.2" fill="none" />
        <path d="M436 98 436 300M300 98 300 300" className="cs-line" strokeWidth="1.4" fill="none" />
        <path
          d="M712 216v32M728 217v32M744 218v32M760 219v32M776 220v32M792 221v32M808 222v32M824 223v32M840 224v32M856 225v32"
          className="cs-line"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M462 190h26" stroke="url(#cs-chrome)" strokeWidth="4" strokeLinecap="round" />

        {/* The nose: a plain upright shell of its own shape, and the star that stands on it. */}
        <path d="M916 300 916 204C916 192 924 186 932 186L938 191 938 296 932 300Z" fill="url(#cs-chrome)" />
        <path d="M921 206v86M926 204v90M931 204v90" stroke="#2a2e40" strokeWidth="1.3" opacity="0.7" />
        <g className="cs-star" transform="translate(927 174)">
          <path d="M0-11 2.2-2.2 11 0 2.2 2.2 0 11-2.2 2.2-11 0-2.2-2.2Z" fill="#fffaf0" />
          <path d="M0-6.5 1.4-1.4 6.5 0 1.4 1.4 0 6.5-1.4 1.4-6.5 0-1.4-1.4Z" fill="#fff" transform="rotate(45)" opacity="0.8" />
        </g>

        {/* A drum headlamp, and the small red lamp at the tail. */}
        <ellipse cx="905" cy="242" rx="17" ry="17" fill="url(#cs-chrome)" />
        <ellipse className="cs-lens" cx="919" cy="242" rx="5.5" ry="15" />
        <rect className="cs-tail" x="78" y="232" width="6" height="18" rx="2" />

        {/* Wings swept over the wheels, joined by the running board. */}
        <path
          d="M938 298C934 256 884 226 812 224 752 224 722 250 704 284 698 296 688 304 664 306L664 316 726 316 726 300A64 64 0 0 1 854 300L938 300Z"
          fill="url(#cs-wing)"
        />
        <path
          d="M332 306C318 300 306 290 296 272 282 244 252 224 212 224 170 224 132 246 112 286L104 300 151 300A64 64 0 0 1 279 300L279 316 332 316Z"
          fill="url(#cs-wing)"
        />
        <rect x="332" y="306" width="332" height="10" rx="2" fill="url(#cs-chrome)" />
        <path d="M940 286h20a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-20zM82 286H62a4 4 0 0 0-4 4v6a4 4 0 0 0 4 4h20z" fill="url(#cs-chrome)" />

        {/* The wheels: plain polished discs. */}
        {[215, 790].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="290" r="52" fill="#0b0c14" />
            <circle cx={cx} cy="290" r="46" fill="none" stroke="#2c3040" strokeWidth="2" />
            <circle cx={cx} cy="290" r="37" fill="url(#cs-disc)" />
            <circle cx={cx} cy="290" r="27" fill="none" stroke="#f1f4f9" strokeOpacity="0.4" strokeWidth="1" />
            <circle cx={cx} cy="290" r="9" fill="url(#cs-chrome)" />
          </g>
        ))}
      </g>
    </svg>
  );
}
