import type { Metadata, Viewport } from "next";
import { Manrope, Outfit } from "next/font/google";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

const body = Manrope({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const display = Outfit({ variable: "--font-display", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Kamínek",
  description: "Náš malý kamínek v kapse, dokud nejsme zase spolu.",
  applicationName: "Kamínek",
  appleWebApp: { capable: true, title: "Kamínek", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/icon-192.png?v=10", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png?v=10", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6e8e3" },
    { media: "(prefers-color-scheme: dark)", color: "#141816" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="cs" className={`${body.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <div className="mx-auto min-h-dvh w-full max-w-[480px]">{children}</div>
        <RegisterSW />
      </body>
    </html>
  );
}
