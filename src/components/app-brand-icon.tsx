const SIZE_CLASSES = {
  sm: "h-7 w-7 rounded-[8px]",
  md: "h-8 w-8 rounded-[10px]",
  lg: "h-9 w-9 rounded-[11px]",
} as const;

const PIXEL_SIZES = {
  sm: 28,
  md: 32,
  lg: 36,
} as const;

export function AppBrandIcon({
  size = "md",
  className = "",
}: {
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const px = PIXEL_SIZES[size];
  return (
    <span
      data-testid="app-brand-icon"
      className={`${SIZE_CLASSES[size]} shrink-0 overflow-hidden inline-flex items-center justify-center border border-[var(--glass-border)] shadow-xs select-none ${className}`}
    >
      <picture className="h-full w-full block">
        <source srcSet="/icon-dark-192.png" media="(prefers-color-scheme: dark)" />
        <img
          src="/icon-light-192.png"
          alt=""
          width={px}
          height={px}
          decoding="async"
          className="h-full w-full object-cover block"
        />
      </picture>
    </span>
  );
}
