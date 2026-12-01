/**
 * The silver car, drawn: a coachbuilder's side elevation, nose to the left.
 * It is the same car as the one in the scene (src/scene/car), laid out from
 * the same lines: a long level bonnet behind an upright prow, wings that
 * carry the lamps, a low roof that falls into a boat tail, and a rear wheel
 * under a spat. The rear door, hinged at its rear edge, stands open, and the
 * warm light inside comes out onto the road.
 *
 * This is what a visitor sees first, and all that a device without 3D, or a
 * browser without scripts, ever sees of it. It is an original shape: no
 * maker's name, badge, mascot or grille. A small eight-point star stands on
 * the bonnet.
 *
 * Paint, glass and tyres take their tones from the stylesheet (the car-*
 * classes in ride.css), so one drawing serves Night and Daybreak. The colours
 * written here are light itself: the lamps, and the cabin with its leather.
 */

/** One step of a gradient: where, a tone from the stylesheet (hi, lit, mid ...) or a colour, and how solid. */
type Step = [at: number, tone: string, solid?: number];

const steps = (...list: Step[]) =>
  list.map(([at, tone, solid], i) => {
    const paint = tone.startsWith("#") ? { stopColor: tone } : { className: `car-${tone}`, stopColor: "currentColor" };
    return <stop key={i} offset={at} stopOpacity={solid} {...paint} />;
  });

/* The lines of the car. First the two wheel openings, the roof and the bonnet; the outline is made from them. */
const ARCH_REAR = "M1013.3 377C1012 370 1008 364 998 360C985 356 965 355 947 355C929 355 909 356 896 360C886 364 882 370 880.7 377";
const ARCH_FRONT = "M340 377C346 371 349 360 347.5 348C345 334 330 322 306 317C296 315 286 314.8 276 314.8C266 314.8 256 315 246 317C222 322 207 334 204.5 348C203 360 206 371 212 377";
const ROOF = "M612 183C628 175 644 173 661 172.6C720 171.2 790 171.2 840.6 172.4C880 173.5 925 179 963 189C1010 201 1075 234 1127 259L1150 270";
const BONNET = "M88 248.8C230 243 400 237.5 544 235.4";
const BODY = `M82 256C82 251.5 84 249 ${BONNET.slice(1)}C566 215 590 194 ${ROOF.slice(1)}C1157 273 1161.5 277 1161.5 283L1161 314C1161 321 1157 325 1151 328C1132 339 1100 357 1062 368.5C1042 374.5 1026 377 ${ARCH_REAR.slice(1)}L${ARCH_FRONT.slice(1)}C190 376.5 172 374 158 369C135 361 108 350 91 340.5C85 337 81.5 332 81 326C79 305 79 280 82 256Z`;
const SHOULDER = "M140 269C200 261 250 258.5 300 259.2C380 261 460 264.9 546 264.9L880 264C920 263 960 262 1000 264C1050 267.5 1110 277 1158 285";
/* The bonnet's own side, set back between the prow and the wing, down round the nose of the wing where the lamp is. */
const RECESS = `${BONNET}L546 256.7C500 254.5 440 251 382 248.9C340 247 300 245.5 276 245.9C245 246.4 215 249 189 252.6C154.8 252.6 127 269.1 127 289.4C127 321.9 154.8 348.4 189 348.4C198 350 205 362 212 380L78 380V248Z`;
const SEAMS = "M520 236V255M740 367.2L551 367.2C548 367.2 546 365 546 362L546 249.5L589 249.5L661 187C665 183.5 669 182 674 182L740 181M892 300.6C906 290 925 285.3 947 285.3C975 285.3 998 293 1012 310C1024 325 1028 350 1028.8 377";
const DOORWAY = "M740 192C740 185 744 181.2 751 181L880 183.5C888 183.8 892 188 892 195L892 362C892 365 890 367.2 887 367.2L745 367.2C742 367.2 740 365 740 362Z";
const PANE = "M603 252C598.5 252 597 249.3 600 246.5L664 192.5C667.5 189.5 671 188 675.5 187.8L732.5 187.2V252Z";
const FAR_PANE = "M750 191H834C839 191 842 194 842 199V238C842 241 840 243 837 243H750Z";
const DOOR_PANE = "M889.5 191L908.5 196V255L889.5 249.5Z";
const STAR = "M9.5 0 1.9.8 4 4 .8 1.9 0 9.5-.8 1.9-4 4-1.9.8-9.5 0-1.9-.8-4-4-.8-1.9 0-9.5 .8-1.9 4-4 1.9-.8Z";

export default function CarStill({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 1200 460" role="img" aria-label={label} className="car-still">
      <defs>
        {/* Paint, top to sill: the sky on the roof and above the shoulder, the horizon in the flank, the road below it. */}
        <linearGradient id="cs-paint" gradientUnits="userSpaceOnUse" x1="0" y1="170" x2="0" y2="380">
          {steps([0, "hi"], [0.045, "lit"], [0.13, "mid"], [0.36, "lit"], [0.5, "lit"], [0.66, "mid"], [0.745, "sheen"], [0.785, "sheen"], [0.83, "low"], [0.93, "deep"], [1, "low"])}
        </linearGradient>
        <linearGradient id="cs-length" gradientUnits="userSpaceOnUse" x1="80" y1="0" x2="1162" y2="0">
          {steps([0, "hi", 0], [0.1, "hi", 0.22], [0.2, "hi", 0.04], [0.5, "hi", 0.1], [0.68, "hi", 0], [0.8, "hi", 0.13], [0.87, "hi", 0], [0.87, "under", 0], [0.94, "under", 0.12], [1, "under", 0.4])}
        </linearGradient>
        <linearGradient id="cs-edge" gradientUnits="userSpaceOnUse" x1="80" y1="0" x2="1162" y2="0">
          {steps([0, "hi", 0], [0.05, "hi", 0.95], [0.5, "hi", 0.75], [0.92, "hi", 0.85], [1, "hi", 0])}
        </linearGradient>
        <linearGradient id="cs-recess" gradientUnits="userSpaceOnUse" x1="0" y1="240" x2="0" y2="380">{steps([0, "mid"], [0.4, "low"], [1, "deep"])}</linearGradient>
        <linearGradient id="cs-belly" gradientUnits="userSpaceOnUse" x1="150" y1="298" x2="172" y2="346">{steps([0, "low", 0], [0.4, "low", 0.85], [1, "deep"])}</linearGradient>
        <linearGradient id="cs-chrome" x1="0" y1="0" x2="0" y2="1">{steps([0, "hi"], [0.4, "lit"], [0.52, "low"], [0.66, "mid"], [1, "hi"])}</linearGradient>
        <linearGradient id="cs-blade">{steps([0, "hi"], [0.45, "lit"], [1, "mid"])}</linearGradient>
        <linearGradient id="cs-disc" x1="0" y1="0" x2="0" y2="1">{steps([0, "lit"], [0.46, "hi"], [0.6, "mid"], [0.8, "low"], [1, "mid"])}</linearGradient>
        <radialGradient id="cs-dome" cx="0.36" cy="0.3" r="0.7">{steps([0, "hi", 0.85], [0.4, "hi", 0.12], [1, "hi", 0])}</radialGradient>
        <radialGradient id="cs-tyre">{steps([0.76, "tyre"], [0.88, "tyre-lit"], [1, "tyre"])}</radialGradient>
        <linearGradient id="cs-under" x1="0" y1="0" x2="0" y2="1">{steps([0, "under", 0.9], [1, "under", 0.3])}</linearGradient>
        <radialGradient id="cs-shadow">{steps([0, "under", 0.9], [0.7, "under", 0.5], [1, "under", 0])}</radialGradient>
        <linearGradient id="cs-glass" x1="0" y1="0" x2="1" y2="1">{steps([0, "glass-lit"], [0.5, "glass"], [1, "glass"])}</linearGradient>
        {/* Light: the cabin and its leather, the door's light on the road and in the air, the lamps. */}
        <linearGradient id="cs-warm" x1="1" y1="0" x2="0" y2="0">{steps([0, "#f4b96e", 0.6], [0.45, "#f4b96e", 0.16], [1, "#f4b96e", 0])}</linearGradient>
        <radialGradient id="cs-cabin" gradientUnits="userSpaceOnUse" cx="800" cy="204" r="190">{steps([0, "#fff6e2"], [0.28, "#fbdca6"], [0.62, "amber"], [1, "#a96a3a"])}</radialGradient>
        <linearGradient id="cs-leather" x1="0" y1="0" x2="0" y2="1">{steps([0, "#fff0d0"], [0.5, "#ecc58d"], [1, "#a87444"])}</linearGradient>
        <linearGradient id="cs-floor" x1="0" y1="0" x2="0" y2="1">{steps([0, "#2b170c"], [1, "#6a4124"])}</linearGradient>
        <radialGradient id="cs-pool" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="86" gradientTransform="translate(815 398) scale(1.9 1)">{steps([0, "#fff1d2"], [0.25, "#ffd896", 0.92], [0.6, "amber", 0.5], [1, "amber", 0])}</radialGradient>
        <radialGradient id="cs-halo">{steps([0, "amber", 0.45], [0.5, "amber", 0.16], [1, "amber", 0])}</radialGradient>
        <radialGradient id="cs-glow">{steps([0, "#fff6e0", 0.9], [0.3, "#ffe9c2", 0.4], [1, "#ffe9c2", 0])}</radialGradient>
        <radialGradient id="cs-wash">{steps([0, "#fff1d6", 0.62], [0.5, "#fff1d6", 0.3], [1, "#fff1d6", 0])}</radialGradient>
        <radialGradient id="cs-throw" fx="0.74">{steps([0, "#fff8e8", 0.95], [0.25, "#ffe9c2", 0.45], [1, "#ffe9c2", 0])}</radialGradient>
        <radialGradient id="cs-lens" cx="0.42">{steps([0, "#ffffff"], [0.55, "#fff7e2"], [1, "#f7cf94"])}</radialGradient>
        <linearGradient id="cs-spectrum" gradientUnits="userSpaceOnUse" x1="140" y1="0" x2="1158" y2="0">{steps([0, "#ff6b87", 0], [0.12, "#ff6b87"], [0.3, "#ffb454"], [0.46, "#f6ef7a"], [0.62, "#62e3a4"], [0.78, "#5cc8ff"], [0.92, "#b391ff"], [1, "#b391ff", 0])}</linearGradient>
        <radialGradient id="cs-red">{steps([0, "#ff5a5f", 0.7], [1, "#ff5a5f", 0])}</radialGradient>
        <filter id="cs-soft" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <clipPath id="cs-clip">
          <path d={BODY} />
        </clipPath>
        <clipPath id="cs-way">
          <path d={DOORWAY} />
        </clipPath>
        <clipPath id="cs-pane">
          <path d={PANE} />
        </clipPath>
      </defs>

      {/* The road under it: its shadow, the lamps' light ahead, and the light from the open door. */}
      <ellipse cx="620" cy="405" rx="560" ry="12" fill="url(#cs-shadow)" />
      <ellipse className="car-lamp-beam" cx="20" cy="410" rx="220" ry="10" fill="url(#cs-wash)" />
      <path className="car-pool" d="M746 402H884L914 399L962 478H652Z" fill="url(#cs-pool)" filter="url(#cs-soft)" />

      {/* Under the car, and the dark houses the wheels stand in. */}
      <path className="car-under" fill="currentColor" d="M206 312H346V377H206ZM882 352H1012V377H882Z" />
      <rect x="262" y="376" width="700" height="27" fill="url(#cs-under)" />

      {/* The wheels: a tyre, the bright lip of the rim, the shade of the drum behind it, and a plain polished disc. */}
      {[276, 947].map((cx) => (
        <g key={cx} transform={`translate(${cx} 340.2)`}>
          <circle r="63.8" fill="url(#cs-tyre)" />
          <circle className="car-lit" r="49.6" fill="currentColor" />
          <circle className="car-under" r="47.8" fill="currentColor" />
          <circle r="44.6" fill="url(#cs-disc)" />
          <circle r="44.6" fill="url(#cs-dome)" />
          <circle className="car-deep" r="36.4" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.1" />
          <circle className="car-hi" r="35.2" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.8" />
          <circle r="9" fill="url(#cs-chrome)" />
          <ellipse cy="-24" rx="84" ry="20" fill="url(#cs-shadow)" />
          <ellipse className="car-under" cy="62.8" rx="32" ry="3" fill="currentColor" opacity="0.8" />
        </g>
      ))}

      {/* The body, and what lies on it: the set-back side of the bonnet, the wing's nose turning under, soft light on wing and haunch. */}
      <path d={BODY} fill="url(#cs-paint)" />
      <g clipPath="url(#cs-clip)">
        <rect x="80" y="160" width="1090" height="230" fill="url(#cs-length)" />
        <path d={RECESS} fill="url(#cs-recess)" />
        <path d="M127 289.4C150 300 190 321 220 342L212 380C205 362 198 350 189 348.4C154.8 348.4 127 321.9 127 289.4Z" fill="url(#cs-belly)" />
        <ellipse cx="226" cy="268" rx="110" ry="17" fill="url(#cs-dome)" opacity="0.6" />
        <ellipse cx="1000" cy="250" rx="130" ry="24" fill="url(#cs-dome)" opacity="0.3" />
        {/* The door's light, thrown back up from the road onto the sill; and a few stars in the paint. */}
        <ellipse className="car-night" cx="816" cy="392" rx="210" ry="62" fill="url(#cs-halo)" />
        <path className="car-hi" d="M409 284h3M503 301h2M595 279h3M666 296h2M960 232h2M1007 280h3M1060 262h2M316 278h2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
        {/* Shut lines: the bonnet, the front door, the spat over the rear wheel. */}
        <path className="car-under" d={SEAMS} fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.1" />
      </g>

      {/* Bright edges: roof, bonnet, the lips of the wheel openings, the shoulder with the coach line under it, the sill. */}
      {/* The shoulder's starlight breaks into colour only when the spectrum is let loose (html[data-rainbow]). */}
      <path d={ROOF + BONNET} fill="none" stroke="url(#cs-edge)" strokeWidth="2.2" strokeLinecap="round" transform="translate(0 1.2)" />
      <path className="car-hi" d={ARCH_FRONT + ARCH_REAR} fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.3" />
      <path d={SHOULDER} fill="none" stroke="url(#cs-edge)" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <path className="car-spectrum" d={SHOULDER} fill="none" stroke="url(#cs-spectrum)" strokeWidth="3" strokeLinecap="round" />
      <path className="car-deep" d={SHOULDER} fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.6" transform="translate(0 5.5)" />
      <path className="car-hi" d="M352 372.6H876" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" />
      <path className="car-under" d={BODY} fill="none" stroke="currentColor" strokeOpacity="0.75" strokeWidth="1.3" />

      {/* The glass: the raked windscreen from the side, and the front door's window with the lit cabin and a seat behind it. */}
      <path d="M552 233.5C570 215 590 197.5 612 186L651 192.5L590 247Z" fill="url(#cs-glass)" />
      <path className="car-hi" d="M555 232C572 215 591 199 611 188" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.2" />
      <path d={PANE} fill="url(#cs-glass)" />
      <g clipPath="url(#cs-pane)">
        <rect x="596" y="186" width="138" height="68" fill="url(#cs-warm)" />
        <path d="M674 254C673 240 676 228 684 222.5C698 216 716 216 724 222C728 226 730 236 731 254Z" fill="#b98a55" opacity="0.8" />
        <path d="M689 254V221M702 254V218.5M715 254V219.5M627 254C628 241 636 233 647 232" fill="none" stroke="#3b2413" strokeOpacity="0.45" strokeWidth="1.2" />
        <path className="car-hi" d="M636 254L688 186H708L656 254Z" fill="currentColor" opacity="0.07" />
      </g>
      <path className="car-hi" d={PANE} fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />

      {/* The prow, a plain polished blade; the lamp in the nose of the wing; the door's handle; the thin red lamp at the tail. */}
      <path d="M82 256C82 251.5 84 249 88 248.8L104 248.1C106 265 104 284 99 300C95 314 89 327 84 334C82 331 81 328 81 326C79 305 79 280 82 256Z" fill="url(#cs-blade)" />
      <ellipse cx="134.4" cy="289.4" rx="9" ry="20" fill="url(#cs-chrome)" />
      <ellipse className="car-lamp-glow" cx="110" cy="289.4" rx="44" ry="26" fill="url(#cs-throw)" />
      <ellipse className="car-lamp" cx="133.2" cy="289.4" rx="6.8" ry="17.6" fill="url(#cs-lens)" />
      <rect x="704" y="269.5" width="25" height="3.6" rx="1.8" fill="url(#cs-chrome)" />
      <ellipse className="car-night" cx="1154" cy="288.6" rx="18" ry="11" fill="url(#cs-red)" />
      <rect className="car-tail" x="1137" y="287" width="24.5" height="3.2" rx="1.6" />

      {/* The star on the bonnet. */}
      <circle className="car-night" cx="96" cy="239.4" r="17" fill="url(#cs-glow)" />
      <path className="car-star" d={STAR} transform="translate(96 239.4) scale(1.12)" />

      {/* The way in. Its light in the air round it, then the lit cabin through the doorway. */}
      <ellipse className="car-night" cx="816" cy="276" rx="150" ry="165" fill="url(#cs-halo)" />
      <path d={DOORWAY} fill="url(#cs-cabin)" />
      <g clipPath="url(#cs-way)">
        {/* The far side: its window with the sky in it, the wood rail under the glass, an armrest. */}
        <path className="car-sky" d={FAR_PANE} fill="currentColor" />
        <path d={FAR_PANE} fill="url(#cs-warm)" opacity="0.4" />
        <path className="car-hi" d="M772 204h3M803 221h2M822 199h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        <path d="M740 246.8H850" stroke="#7d4f2c" strokeWidth="3.6" />
        <path d="M740 244.6H850" stroke="#fbe5bd" strokeOpacity="0.8" strokeWidth="0.9" />
        <rect x="760" y="272" width="46" height="8" rx="4" fill="#fdeccb" />
        <path d="M763 281.6h40" stroke="#a8743f" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
        {/* The floor, the back of the front seat, and the rear seat: its fluted back, its cushion, its armrest. */}
        <path d="M738 344H894V368H738Z" fill="url(#cs-floor)" />
        <path d="M738 214C750 212 757 221 758 234L761 344H738Z" fill="url(#cs-leather)" stroke="#8a5a34" strokeOpacity="0.6" strokeWidth="1.2" />
        <path d="M838 300C838 268 843 236 851 216C855 207 862 203 872 203H894V300Z" fill="url(#cs-leather)" />
        <path d="M850 296L859 214M861 296L868 207M872 296L877 205M883 296L886 205" fill="none" stroke="#a8743f" strokeOpacity="0.5" strokeWidth="1" />
        <path d="M790 322C788 308 795 299 810 298H894V338H800C794 338 791 331 790 322Z" fill="url(#cs-leather)" />
        <path d="M852 215C856 207 863 204.6 872 204.6H892M798 301C802 299.6 806 299.4 810 299.4H892" fill="none" stroke="#fff8e6" strokeOpacity="0.9" strokeWidth="1.7" />
        <path d="M822 283H850A8 8 0 0 1 858 291V299H814V291A8 8 0 0 1 822 283Z" fill="#fdeccb" />
        <path d="M814 299.6H858M840 300H894" stroke="#8a5a34" strokeOpacity="0.45" strokeWidth="1.4" />
        <path d="M798 338H894V350H803Z" fill="#70421f" />
        {/* The bright tread of the sill, the lamp in the roof, and the frame of the doorway in shade. */}
        <path d="M741 362.5H891V367.5H741Z" fill="#ffe7bd" />
        <ellipse cx="800" cy="188" rx="46" ry="12" fill="url(#cs-glow)" />
        <ellipse cx="800" cy="185.6" rx="12" ry="2.6" fill="#fffdf4" />
        <path d={DOORWAY} fill="none" stroke="#6b3d1c" strokeOpacity="0.5" strokeWidth="4" />
      </g>

      {/* The door itself, seen almost edge on: its lined inner face, its window, and the edge that meets the latch. */}
      <path d="M886 183L912 190V392L886 367Z" fill="url(#cs-leather)" />
      <path className="car-mid" d="M886 183L912 190V259.5L886 253Z" fill="currentColor" />
      <path d={DOOR_PANE} fill="url(#cs-glass)" />
      <path d={DOOR_PANE} fill="url(#cs-warm)" opacity="0.5" />
      <path d="M886 254L912 260.5" stroke="#7d4f2c" strokeWidth="3.4" />
      <path d="M890.5 296L908 300.5" stroke="#fdeccb" strokeWidth="6" strokeLinecap="round" />
      <path d="M890.5 300.4L908 305M889 338L909.5 345V378" fill="none" stroke="#8a5a34" strokeOpacity="0.55" strokeWidth="1.2" />
      <path d="M912 190L926 191.5V394L912 392Z" fill="url(#cs-recess)" />
      <rect className="car-hi" x="916.5" y="288" width="5" height="12" rx="1.5" fill="currentColor" opacity="0.6" />
      <path className="car-hi" d="M926 191.5V394" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
      {/* The door's light on the edge of the pillar in front of it. */}
      <path className="car-amber" d="M739.2 190V362" stroke="currentColor" strokeOpacity="0.8" strokeWidth="1.4" />
    </svg>
  );
}
