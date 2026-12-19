import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import "./soft.css";

// Figtree (OFL) for everything: a friendly, open sans that stays calm at both display and reading sizes.
const sans = Figtree({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Mashle",
  description: "Private word games for friends.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f0" },
    { media: "(prefers-color-scheme: dark)", color: "#16181b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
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
