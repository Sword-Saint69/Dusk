import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dusk",
  description: "Open-source Jira alternative for small teams: projects, sprints, tasks, meeting notes, quotes, attendance and KPIs.",
  icons: {
    icon: [
      { url: "/dusk-icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/dusk-icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/dusk-icon.svg",
  },
};

const themeScript = `(function(){try{var t=localStorage.getItem("kairso-theme");if(!t){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){document.documentElement.setAttribute("data-theme","light")}})()`;

import { AppProviders } from "@/components/providers/AppProviders";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Cấu hình runtime cho client (Firebase/WS khi self-host) — phải nạp trước app. */}
        <script src="/env-config.js" />
        <link rel="icon" href="/dusk-icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/dusk-icon.svg" />
        {/* TODO: tự host font bằng next/font/local trước khi lên production. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
