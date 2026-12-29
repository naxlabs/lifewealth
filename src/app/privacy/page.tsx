import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/Brand";
import { hostOf, site } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: `${site.name} has no login and no server: your data stays on your device.`,
  alternates: { canonical: "/privacy/" },
};

export default function PrivacyPage() {
  return (
    <article className="flex max-w-2xl flex-col gap-6 pt-2 pb-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Privacy</h1>
        <p className="text-muted">
          {site.name} has no login and no server that receives your data. Everything you enter is stored and processed on
          your own device.
        </p>
      </header>

      <Section title="What stays on your device">
        <ul className="list-disc pl-5">
          <li>Your daily scores, notes and settings, including your name, date of birth and life expectancy.</li>
          <li>All charts, the heatmap, the life calendar and every PDF are created on the device.</li>
          <li>Data is kept in your browser&apos;s local storage (IndexedDB) for this site only.</li>
        </ul>
      </Section>

      <Section title="What we never do">
        <ul className="list-disc pl-5">
          <li>No accounts, email addresses or passwords.</li>
          <li>No uploading of anything you enter. There is no database on our side.</li>
          <li>No trackers, ads, cookies for tracking, or analytics scripts in the app.</li>
        </ul>
      </Section>

      <Section title="How the app reaches you">
        <p>
          The app&apos;s own files (pages, code, icons) are served by {site.hostingProvider} from {hostOf(site.url)}. Like
          any website, {site.hostingProvider} handles standard request details such as your IP address and browser type to deliver those
          files securely. These requests never contain your scores or other data. After the first visit the app is saved
          on your device and works offline.
        </p>
      </Section>

      <Section title="Social media links (optional)">
        <p>
          Links you attach to your diary are stored on your device like your notes. Embedded posts are not loaded until you
          tap <strong>Show post</strong>, unless you turn on automatic loading in Settings. When a post loads, it comes
          directly from that platform (for example Instagram, YouTube or X), which then sees your IP address and may use
          its own cookies under its own privacy policy. {site.name} never sends your notes or scores to these platforms.
        </p>
      </Section>

      <Section title="When data leaves your device">
        <p>
          Only when you choose to: exporting a JSON or CSV backup, creating a PDF, or sharing your day as an image, PDF or
          text. Shares include your scores and status, never your notes. Where they go is up to you.
        </p>
      </Section>

      <Section title="Keeping your data safe">
        <ul className="list-disc pl-5">
          <li>Clearing site data in your browser, or uninstalling the app, deletes your data from that device.</li>
          <li>Some browsers clear data from sites that are not used for a while. Installing the app helps prevent this.</li>
          <li>
            Export a backup now and then from <Link href="/settings/" className="text-accent underline">Settings</Link>.
          </li>
        </ul>
      </Section>

      <Section title="Check it yourself">
        <p>
          {site.name} is open source. You can read the{" "}
          <a href={site.sourceUrl} target="_blank" rel="noopener" className="text-accent underline">
            source code
          </a>{" "}
          to see exactly what happens with your data.
        </p>
      </Section>

      <p className="text-sm text-muted">Last updated 30 December 2026.</p>
      <Brand />
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="flex flex-col gap-2 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}
