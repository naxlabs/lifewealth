import Link from "next/link";
import { site } from "@/config/site";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-3 pt-10">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-muted">This page does not exist in {site.name}.</p>
      <Link href="/" className="flex h-12 items-center rounded-xl bg-accent px-5 font-semibold text-accent-fg">
        Back to Today
      </Link>
    </div>
  );
}
