import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "messy",
  description: "Multi-tenant Bangladesh mess meal, bazar, and expense register",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "messy",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F3EEE3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F3EEE3] font-sans text-[#1A1A1A]">
        {children}
      </body>
    </html>
  );
}
