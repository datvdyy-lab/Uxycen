import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { themeBoot } from "@/components/theme/theme-script";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Uxycen — life and career, negotiated",
    template: "%s · Uxycen",
  },
  description:
    "Neptune is Uxycen’s adaptive life-and-career assistant for final-year students and fresh graduates. It negotiates schedules, job deadlines, meals, and spending allowances together.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${sans.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full">
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
        <div className="app-backdrop pointer-events-none fixed inset-0 -z-10" />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
