import { SomaliLanding, somaliPageMetadata } from "@/components/marketing/somali-landing";
import { LOCALES } from "@/lib/i18n/config";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export const metadata = somaliPageMetadata("whatsapp-bot-uganda");

export default function Page() {
  return <SomaliLanding slug="whatsapp-bot-uganda" />;
}
