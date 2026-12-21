import type { Metadata } from "next";
import { LifeScreen } from "./LifeScreen";

export const metadata: Metadata = { title: "Life in weeks" };

export default function LifePage() {
  return <LifeScreen />;
}
