"use client";

import React from "react";

export function BrandLogo({
  size = 22,
  withWordmark = true,
  className = "",
}: {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}) {
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <div className={`tsl-brand group inline-flex items-center gap-3 cursor-pointer select-none ${className}`}>
      {/* 21st.dev signature 3x3 living pixel mark */}
      <div className="relative flex items-center justify-center p-1.5 rounded-lg border border-line bg-surface group-hover:border-brand/40 group-hover:shadow-xs transition duration-300">
        <svg
          className="tsl-mark"
          width={size}
          height={size}
          viewBox="0 0 22 22"
          aria-hidden="true"
        >
          {cells.map((i) => (
            <rect
              key={i}
              x={(i % 3) * 8}
              y={Math.floor(i / 3) * 8}
              width="6"
              height="6"
              rx="1"
              fill={i === 4 ? "var(--color-brand)" : "currentColor"}
              className="text-ink transition-all duration-300"
            />
          ))}
        </svg>
      </div>

      {withWordmark && (
        <div className="flex flex-col">
          <span className="font-serif text-[17px] font-normal tracking-tight text-ink leading-tight">
            AI Market
          </span>
          <span className="font-mono text-[9.5px] font-medium tracking-widest uppercase text-muted -mt-0.5">
            Intelligence · v2.1
          </span>
        </div>
      )}
    </div>
  );
}

export function BrandLogoWhite({ size = 22 }: { size?: number }) {
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <div className="tsl-brand group inline-flex items-center gap-3 select-none">
      <div className="relative flex items-center justify-center p-1.5 rounded-lg border border-white/20 bg-white/10 backdrop-blur-md group-hover:border-white/40 transition duration-300">
        <svg
          className="tsl-mark"
          width={size}
          height={size}
          viewBox="0 0 22 22"
          aria-hidden="true"
        >
          {cells.map((i) => (
            <rect
              key={i}
              x={(i % 3) * 8}
              y={Math.floor(i / 3) * 8}
              width="6"
              height="6"
              rx="1"
              fill={i === 4 ? "#60a5fa" : "#ffffff"}
              className="transition-all duration-300"
            />
          ))}
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="font-serif text-[19px] font-normal tracking-tight text-white leading-tight">
          AI Market
        </span>
        <span className="font-mono text-[10px] font-medium tracking-widest uppercase text-white/70 -mt-0.5">
          Intelligence · Layer
        </span>
      </div>
    </div>
  );
}
