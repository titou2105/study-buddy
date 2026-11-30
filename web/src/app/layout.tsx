import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";

// Polices du design system. Variables nommées --font-jakarta / --font-jetbrains (et pas --font-sans),
// sinon `--font-sans: var(--font-sans)` dans globals.css se référencerait lui-même.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const metadata: Metadata = {
  title: "Study Buddy — un tuteur qui cite ses sources",
  description: "Pose une question (Git, AWS, maths, histoire) : le tuteur répond à partir de sources de confiance et les cite.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning : next-themes pose la classe `dark` avant React, c'est voulu.
    <html lang="fr" className={`${jakarta.variable} ${jetbrains.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        {/* Thème clair/sombre : suit l'appareil par défaut, le visiteur peut basculer. */}
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
