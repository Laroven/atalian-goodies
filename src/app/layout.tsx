import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { Toaster } from "sonner";
import "./globals.css";

const montserrat = localFont({ src: "../fonts/montserrat.woff2", variable: "--font-montserrat", weight: "100 900", display: "swap" });
const inter = localFont({ src: "../fonts/inter.woff2", variable: "--font-inter", weight: "100 900", display: "swap" });
export const metadata: Metadata = { title: { default: "ATALIAN — Plateforme Goodies", template: "%s · ATALIAN Goodies" }, description: "Plateforme interne de commande de goodies et supports de communication.", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#14283A" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await headers(); // rendu à la requête : application privée et CSP par nonce
  return (
    <html lang="fr" className={`${montserrat.variable} ${inter.variable}`}>
      <body>
        {children}
        <Toaster position="bottom-right" closeButton toastOptions={{ classNames: { toast: "!rounded-lg !border-line !font-sans !text-[.9375rem] !text-night !shadow-lift", success: "[&_[data-icon]]:!text-leaf-deep", error: "[&_[data-icon]]:!text-bad" } }} />
      </body>
    </html>
  );
}
