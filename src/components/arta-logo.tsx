"use client";

interface ArtaLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
}

const SIZE_MAP = {
  sm: { img: "h-8 w-8", text: "text-base" },
  md: { img: "h-9 w-9", text: "text-lg" },
  lg: { img: "h-14 w-14", text: "text-2xl" },
} as const;

export function ArtaLogo({ size = "md", showWordmark = true }: ArtaLogoProps) {
  const styles = SIZE_MAP[size];

  return (
    <span className="inline-flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon.svg"
        alt="Logo Arta"
        className={`${styles.img} shrink-0 rounded-lg`}
      />
      {showWordmark ? (
        <span
          className={`font-semibold tracking-tight text-foreground ${styles.text}`}
        >
          Arta
        </span>
      ) : null}
    </span>
  );
}
