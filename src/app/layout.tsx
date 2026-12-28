import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ContaDZ — نظام محاسبي ذكي للتجارة الإلكترونية في الجزائر",
  description:
    "منصة ContaDZ للمحاسبة الذكية للتجار الإلكترونيين في الجزائر: إدارة الطلبيات، شركات التوصيل، المرتجعات، النظام المحاسبي المالي SCF، ومساعد الذكاء الاصطناعي.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="font-sans antialiased min-h-screen bg-[#f4f7fb] text-slate-900">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
