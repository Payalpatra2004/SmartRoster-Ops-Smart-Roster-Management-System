import type { Metadata } from "next";
import { AppProvider } from "@/components/AppContext";
import { HeaderBar } from "@/components/HeaderBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartRoster Ops — D2C Roster & Coverage Management",
  description:
    "Constraint-driven monthly roster generator, coverage validator, and conflict resolver for multi-brand D2C operations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AppProvider>
          <div className="flex min-h-screen flex-col">
            <HeaderBar />
            <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6">
              {children}
            </main>
          </div>
        </AppProvider>
      </body>
    </html>
  );
}
