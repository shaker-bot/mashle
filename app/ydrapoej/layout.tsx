import type { Metadata } from "next";
import "./ydrapoej.css";

export const metadata: Metadata = {
  title: "Ydrapoej · Mashle",
  description: "A quiz board game for friends.",
};

export default function YdrapoejLayout({ children }: { children: React.ReactNode }) {
  return <div className="mode-ydra">{children}</div>;
}
