export function DuskLogo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="8" fill="currentColor" className="text-accent" />
      <path
        d="M19.5 7.5A8.5 8.5 0 1 0 24.5 22.2A7 7 0 1 1 19.5 7.5Z"
        fill="currentColor"
        className="text-accent-on"
      />
    </svg>
  );
}
