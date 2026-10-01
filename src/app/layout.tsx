import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CronKit API — Cron Expression Parser & Builder",
  description:
    "Turn plain English into cron, cron into plain English, calculate next run times, validate expressions, and list timezones — in one API call.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
