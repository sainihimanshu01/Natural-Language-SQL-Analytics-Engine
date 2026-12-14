import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PulseSQL — Data Analytics Workspace",
  description:
    "Modern dark/light data analytics workspace with CSV upload, schema profiling, natural-language Q&A, SQL execution, and interactive charts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
        {children}
      </body>
    </html>
  );
}
