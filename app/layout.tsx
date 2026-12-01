import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Oakland Opportunity Scroll",
  description: "Scholarships and internships for Oakland youth ages 14–19.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
