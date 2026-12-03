import type { Metadata } from "next";
import { Noto_Sans_Malayalam, Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/providers/auth-provider";
import { FavoritesProvider } from "@/providers/favorites-provider";
import { RealtimeProvider } from "@/providers/realtime-provider";
import "./globals.css";

// English text uses Plus Jakarta Sans; Malayalam letters use Noto Sans Malayalam.
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const notoMalayalam = Noto_Sans_Malayalam({
  variable: "--font-malayalam",
  subsets: ["malayalam"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return {
    title: {
      default: `${t("appName")} — ${t("tagline")}`,
      template: `%s | ${t("appName")}`,
    },
    description: t("tagline"),
  };
}

// The ROOT layout wraps every page:
// - NextIntlClientProvider → translations available in client components
// - AuthProvider          → login state available everywhere (useAuth)
// - RealtimeProvider      → the live connection (notifications, chat) while logged in
// - FavoritesProvider     → which workers this user saved (♥), shared by all heart buttons
// - Toaster               → pop-up messages (toast.success / toast.error)
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${jakarta.variable} ${notoMalayalam.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <AuthProvider>
            <RealtimeProvider>
              <FavoritesProvider>{children}</FavoritesProvider>
            </RealtimeProvider>
          </AuthProvider>
          <Toaster richColors position="top-center" />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
