// Server shell for the landing page: owns SEO metadata (impossible from a
// client component) and renders the interactive experience.
import type { Metadata } from "next";
import { APP_NAME, APP_TAGLINE, appUrl } from "@/lib/config";
import { LandingExperience } from "@/components/landing/landing";

const description =
  `${APP_NAME} trains an AI support chatbot on your website, docs and FAQ, watches your uptime ` +
  "around the clock, and publishes a status page. During an outage the bot tells visitors the " +
  "truth and links live updates — instead of hallucinating while your inbox burns.";

export const metadata: Metadata = {
  title: `${APP_NAME} — the support bot that knows when you're down`,
  description,
  openGraph: {
    title: `${APP_NAME} — ${APP_TAGLINE}`,
    description,
    url: appUrl(),
    siteName: APP_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME} — the support bot that knows when you're down`,
    description,
  },
};

export default function LandingPage() {
  return <LandingExperience />;
}
