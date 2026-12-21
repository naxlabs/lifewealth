/* eslint-disable @next/next/no-img-element -- static export: next/image is unoptimized, plain <img> is lighter */

interface BrandProps {
  /** "md" for the sidebar and About, "lg" for the welcome screen. */
  size?: "md" | "lg";
  className?: string;
}

/**
 * LifeWealth app icon and wordmark, with the NAXLabs logo and its website
 * (naxlabs.org) below the text. Both link to naxlabs.org.
 * The NAXLabs logo has a light-lettered version for dark backgrounds; CSS in
 * globals.css shows the right one for the active theme.
 */
export function Brand({ size = "md", className = "" }: BrandProps) {
  const icon = size === "lg" ? 48 : 36;
  const logoHeight = size === "lg" ? 18 : 14;
  const logoWidth = Math.round((291 / 48) * logoHeight);

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img src="/icons/icon.svg" alt="" width={icon} height={icon} className="shrink-0 rounded-[22%]" />
      <div className="flex min-w-0 flex-col gap-1">
        <span className={`leading-none font-bold tracking-tight ${size === "lg" ? "text-2xl" : "text-lg"}`}>
          LifeWealth
        </span>
        <a
          href="https://naxlabs.org"
          target="_blank"
          rel="noopener"
          aria-label="by NAXLabs, naxlabs.org (opens in a new tab)"
          className="flex w-fit items-center gap-1.5 rounded text-[11px] leading-none text-muted hover:text-fg"
        >
          by
          <img
            src="/brand/naxlabs.png"
            alt="NAXLabs"
            width={logoWidth}
            height={logoHeight}
            className="logo-light block"
          />
          <img
            src="/brand/naxlabs-dark.png"
            alt="NAXLabs"
            width={logoWidth}
            height={logoHeight}
            className="logo-dark hidden"
          />
        </a>
        <a
          href="https://naxlabs.org"
          target="_blank"
          rel="noopener"
          className="w-fit text-xs font-medium text-accent underline-offset-2 hover:underline"
        >
          naxlabs.org
        </a>
      </div>
    </div>
  );
}
