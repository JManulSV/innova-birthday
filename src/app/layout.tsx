/**
 * Root layout: the HTML shell shared by every page, with the Spanish
 * (Mexico) language tag, the app title and the global styles.
 */
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Page metadata shared by every route. */
export const metadata: Metadata = {
  title: "InnovaBirthday",
};

/**
 * Wraps every page in the `<html>` and `<body>` elements.
 *
 * @param props - The page to render as `children`.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
