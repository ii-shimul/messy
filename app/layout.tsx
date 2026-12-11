import type { Metadata, Viewport } from "next";
import { LanguageProvider } from "@/components/language-provider";
import "./globals.css";

const LOCALE_INIT_SCRIPT = `(function(){try{var l=localStorage.getItem("messy_lang");if(l!=="en"&&l!=="bn"){var m=document.cookie.match(/(?:^|; )messy_lang=(en|bn)/);if(m)l=m[1];}if(l==="bn"){document.documentElement.lang="bn";}}catch(e){}})();`;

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
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-[#F3EEE3] font-sans text-[#1A1A1A]">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
