"use client";

interface ArtaLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
}

const SIZE_MAP = {
  sm: { img: "h-8 w-8", text: "px-2 py-0.5 text-sm" },
  md: { img: "h-9 w-9", text: "px-2.5 py-0.5 text-base" },
  lg: { img: "h-14 w-14", text: "px-4 py-1 text-lg" },
} as const;

export function ArtaLogo({ size = "md", showWordmark = true }: ArtaLogoProps) {
  const styles = SIZE_MAP[size];

  return (
    <span className="inline-flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon.svg"
        alt="Logo Arta"
        className={`${styles.img} shrink-0 rounded-xl shadow-[var(--shadow-card)]`}
      />
      {showWordmark ? (
        <span
          className={`-rotate-2 rounded-lg border-2 border-foreground/80 bg-cream font-extrabold tracking-wider text-primary-dark ${styles.text}`}
        >
          ARTA
        </span>
      ) : null}
    </span>
  );
}
