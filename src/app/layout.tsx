import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Veloura — Modern Dining House",
  description: "Premium restaurant and fine dining Next.js template.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
