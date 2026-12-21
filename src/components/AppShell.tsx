"use client";

import { useEffect, type ReactNode } from "react";
import { useSettings } from "@/db/hooks";
import "@/lib/install"; // start listening for the install event as early as possible
import { Nav } from "./Nav";
import { UpdatePrompt } from "./UpdatePrompt";

export function AppShell({ children }: { children: ReactNode }) {
  const { settings } = useSettings();

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "system") delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
    try {
      localStorage.setItem("lw-theme", settings.theme);
    } catch {
      // storage can be unavailable (private mode); the theme still applies for this visit
    }
  }, [settings.theme]);

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-accent px-4 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Nav />
      <main
        id="main"
        className="mx-auto min-h-dvh w-full max-w-3xl lg:w-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:ml-60 lg:max-w-none lg:px-10 lg:pb-10"
      >
        <div className="mx-auto w-full max-w-[1120px]">{children}</div>
      </main>
      <UpdatePrompt />
    </>
  );
}
