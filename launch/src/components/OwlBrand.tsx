import React from "react";

export function OwlMark({
  className = "w-6 h-6",
  inverted = true,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const cutout = inverted ? "#171416" : "#FBF8F4";
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 5L11.5 9.2H20.5L27 5L28 15C28 22.8 22.8 28 16 28.5C9.2 28 4 22.8 4 15L5 5Z"
        fill="currentColor"
      />
      <g className="owl-eye">
        <circle cx="10.8" cy="14.5" r="4.4" fill={cutout} />
        <circle cx="10.8" cy="14.5" r="2.0" fill="#793D53" />
      </g>
      <g className="owl-eye">
        <circle cx="21.2" cy="14.5" r="4.4" fill={cutout} />
        <circle cx="21.2" cy="14.5" r="2.0" fill="#793D53" />
      </g>
      <path d="M16 17L18 20L16 22.6L14 20L16 17Z" fill={cutout} />
    </svg>
  );
}

export function OwlWordmark({ className = "h-[20px] w-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 34"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="owl"
    >
      <circle cx="14" cy="20" r="8" stroke="currentColor" strokeWidth="5.4" />
      <path
        d="M29.5 13L32.2 24.2C33.2 28.6 38.8 28.6 40 24.2L42.5 16.5L45 24.2C46.2 28.6 51.8 28.6 52.8 24.2L55.5 13"
        stroke="currentColor"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M64.5 6.5V23.8C64.5 27.1 66.8 28.2 70 28.2"
        stroke="currentColor"
        strokeWidth="5.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

