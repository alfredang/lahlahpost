import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/theme";
import { SITE_URL } from "@/lib/base-url";
import "./globals.css";

const grotesk = Space_Grotesk({
  variable: "--font-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jbmono = JetBrains_Mono({
  variable: "--font-jbmono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

// Production origin. Used for absolute canonical / OG URLs; the env var lets a
// staging build point elsewhere.

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // "./" resolves to each route's own path with the query string dropped, so
  // every page self-canonicalises (GSC "Duplicate without user-selected
  // canonical" was raised for pages that had no canonical at all).
  alternates: { canonical: "./" },
  title: {
    default: "LahLah Post: schedule videos and social posts to every channel",
    template: "%s · LahLah Post",
  },
  description:
    "Schedule one video to YouTube, Instagram and TikTok, or a written post to Facebook, LinkedIn and more. Pick a time or take the next free slot. Free for one year.",
  keywords: [
    "social media API", "post to all platforms", "social media scheduler",
    "social media automation", "TikTok API", "Instagram API", "YouTube API",
  ],
  openGraph: {
    title: "LahLah Post: schedule videos and social posts to every channel",
    description: "One video or one written post, sent to every channel you choose, now or at the time you pick. Free for one year.",
    type: "website",
    siteName: "LahLah Post",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${grotesk.variable} ${jbmono.variable} antialiased min-h-screen flex flex-col`}>
        {children}
      </body>
    </html>
  );
}
