import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lights Out",
  description: "An anonymous shared canvas for the thoughts that keep you up at night.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  //no maximumScale: readers must be able to zoom the page (WCAG 1.4.4).
  //the canvas still handles its own pinch, because it sets touch-action: none.
  themeColor: "#0b0f1a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
