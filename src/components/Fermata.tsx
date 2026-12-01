/**
 * The site's sign: a fermata, the mark a score writes over a note to say
 * "hold". An arc over a dot. It is drawn here, so it is not a file to fetch.
 */
export default function Fermata({ label, className }: { label?: string; className?: string }) {
  return (
    <svg
      className={className ? `fermata-sign ${className}` : "fermata-sign"}
      viewBox="0 0 30 20"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d="M1 19C1 8.4 6.9 1 15 1s14 7.4 14 18h-2.3C26.7 10.6 21.6 5 15 5S3.3 10.6 3.3 19z" />
      <circle cx="15" cy="16.4" r="2.6" />
    </svg>
  );
}
