import type { Metadata, Viewport } from "next";
import { Anybody, Instrument_Sans } from "next/font/google";
import "./globals.css";

// Anybody (set at 75% width) for titles and words in play; Instrument Sans for the rest. Both are OFL.
const display = Anybody({ subsets: ["latin"], variable: "--font-display", axes: ["wdth"] });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans", axes: ["wdth"] });

export const metadata: Metadata = {
  title: "Mashle",
  description: "Private word games for friends.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f1ed" },
    { media: "(prefers-color-scheme: dark)", color: "#121314" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <div className="shell">
          <header className="masthead">
            <a href="/" className="wordmark" rel="home">
              Mashle
            </a>
            <span className="masthead-note">Invite only</span>
          </header>
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}
