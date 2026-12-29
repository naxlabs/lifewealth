/* eslint-disable @next/next/no-img-element -- static export: next/image is unoptimized, plain <img> is lighter */
import { hostOf, site } from "@/config/site";

interface BrandProps {
  /** "md" for the sidebar and About, "lg" for the welcome screen. */
  size?: "md" | "lg";
  className?: string;
}

/** App icon and name, with the maker's logo and website below (see src/config/site.ts). */
export function Brand({ size = "md", className = "" }: BrandProps) {
  const icon = size === "lg" ? 48 : 36;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img src="/icons/icon.svg" alt="" width={icon} height={icon} className="shrink-0 rounded-[22%]" />
      <div className="flex min-w-0 flex-col gap-1">
        <span className={`leading-none font-bold tracking-tight ${size === "lg" ? "text-2xl" : "text-lg"}`}>
          {site.name}
        </span>
        <MakerLinks logoHeight={size === "lg" ? 18 : 14} />
      </div>
    </div>
  );
}

/** The logo has a light-lettered version for dark backgrounds; globals.css shows the right one. */
function MakerLinks({ logoHeight }: { logoHeight: number }) {
  const { maker } = site;
  if (!maker) return null;
  const { logo } = maker;
  const size = { width: Math.round((logo.width / logo.height) * logoHeight), height: logoHeight };

  return (
    <>
      <a
        href={maker.url}
        target="_blank"
        rel="noopener"
        aria-label={`by ${maker.name}, ${hostOf(maker.url)} (opens in a new tab)`}
        className="flex w-fit items-center gap-1.5 rounded text-[11px] leading-none text-muted hover:text-fg"
      >
        by
        <img src={logo.light} alt={maker.name} {...size} className="logo-light block" />
        <img src={logo.dark} alt={maker.name} {...size} className="logo-dark hidden" />
      </a>
      <a
        href={maker.url}
        target="_blank"
        rel="noopener"
        className="w-fit text-xs font-medium text-accent underline-offset-2 hover:underline"
      >
        {hostOf(maker.url)}
      </a>
    </>
  );
}
