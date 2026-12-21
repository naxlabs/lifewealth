import type { Metadata } from "next";
import { HeatmapScreen } from "./HeatmapScreen";

export const metadata: Metadata = { title: "Heatmap" };

export default function HeatmapPage() {
  return <HeatmapScreen />;
}
