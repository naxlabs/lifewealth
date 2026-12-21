"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { Brand } from "./Brand";
import { DiaryIcon, HeatmapIcon, InsightsIcon, LifeIcon, SettingsIcon, TodayIcon } from "./Icons";

// Phones show at most five tabs (platform guidance); Life Diary is in the sidebar on large screens
// and reachable from Today and the Life calendar on phones.
const TABS: { href: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>>; desktopOnly?: boolean }[] = [
  { href: "/", label: "Today", Icon: TodayIcon },
  { href: "/heatmap/", label: "Heatmap", Icon: HeatmapIcon },
  { href: "/life/", label: "Life", Icon: LifeIcon },
  { href: "/diary/", label: "Life Diary", Icon: DiaryIcon, desktopOnly: true },
  { href: "/insights/", label: "Insights", Icon: InsightsIcon },
  { href: "/settings/", label: "Settings", Icon: SettingsIcon },
];

const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** Bottom tab bar on phones and tablets, left sidebar from 1024 px. */
export function Nav() {
  const pathname = normalize(usePathname() ?? "/");

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:inset-y-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:pb-0"
    >
      <Brand className="hidden px-5 pt-7 pb-6 lg:flex" />
      <ul className="mx-auto flex max-w-lg justify-around lg:mx-0 lg:max-w-none lg:flex-col lg:gap-1 lg:px-3">
        {TABS.map(({ href, label, Icon, desktopOnly }) => {
          const active = normalize(href) === pathname;
          return (
            <li key={href} className={desktopOnly ? "hidden lg:block" : "flex-1 lg:flex-none"}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-sm ${
                  active ? "text-accent lg:bg-accent-soft" : "text-muted hover:text-fg lg:hover:bg-surface"
                }`}
              >
                <Icon className="size-6" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
