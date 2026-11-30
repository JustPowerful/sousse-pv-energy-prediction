import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sousse Solar | PV forecast",
  description: "Hourly solar power forecasts and single-observation predictions for Sousse.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
