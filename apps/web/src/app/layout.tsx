import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";

import { ThemeProvider } from "@/components/theme-provider";
import { MessageToaster } from "@/components/ui/message-toast";
import { TooltipProvider } from "@/components/ui/tooltip";

import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Knowledge Base",
  description: "块编辑团队知识库",
};

/** Mobile shell / Capacitor: lock pinch-zoom; cover notch with safe-area CSS. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className={`${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full overflow-x-hidden overscroll-none">
        <ThemeProvider>
          <TooltipProvider>
            {children}
            <MessageToaster />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
