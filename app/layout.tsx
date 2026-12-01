import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bolo Order",
  description: "Voice-first ordering for India's distributors: shopkeepers speak, clerks approve one tap.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
