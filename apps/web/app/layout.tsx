import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Email Job Scheduler",
  description: "Dashboard for scheduling and managing email jobs",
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
