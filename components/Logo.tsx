export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <g fill="#fff">
        <rect x="7" y="13" width="3.6" height="6" rx="1.8" />
        <rect x="14.2" y="8" width="3.6" height="16" rx="1.8" />
        <rect x="21.4" y="11" width="3.6" height="10" rx="1.8" />
      </g>
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-semibold tracking-tight ${className}`}>
      <LogoMark className="text-brand" size={28} />
      <span>Outloud</span>
    </span>
  );
}
