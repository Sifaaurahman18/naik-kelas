import type { Metadata } from "next";
import { DM_Sans, Lora } from "next/font/google";
import AiAssistantWidget from "./component/ai/AiAssistantWidget";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Naik Kelas — Integrated Learning Marketplace",
  description:
    "Temukan pembelajaran akademik, kursus, workshop, pelatihan, dan pengembangan kompetensi dari satu platform.",
  icons: {
    icon: "/naik-kelas-logo-v2.png",
    apple: "/naik-kelas-logo-v2.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body
        className={`${dmSans.variable} ${lora.variable}`}
      >
        {children}
        <AiAssistantWidget />
      </body>
    </html>
  );
}