export function BrandLogo({
  size = 36,
  withWordmark = true,
}: {
  size?: number;
  withWordmark?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="brand-gradient flex items-center justify-center rounded-xl text-white shadow-sm"
        style={{ width: size, height: size }}
        aria-hidden
      >
        <svg
          width={size * 0.56}
          height={size * 0.56}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 18 L9 11 L13 14 L20 5" />
          <circle cx="20" cy="5" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      </div>
      {withWordmark && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold text-ink">AI Market</div>
          <div className="text-[15px] font-semibold text-ink -mt-1">Intelligence</div>
        </div>
      )}
    </div>
  );
}
