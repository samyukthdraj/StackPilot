import type { Metadata } from "next";
import { PremiumLandingContainer } from "@/components/landing/premium-landing-container";
import { fetchPublicStatsOnServer } from "@/lib/api/public-stats";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "StackPilot | AI Career Intelligence for Developers",
  description:
    "Stop getting rejected by ATS. Use StackPilot's AI to optimize your resume, identify skill gaps, and match with the best developer jobs in the market.",
  keywords: [
    "StackPilot",
    "AI career coach",
    "ATS resume scanner",
    "developer job matching",
    "tech career growth",
  ],
};

export default async function LandingPage() {
  const { stats, fetchedAt } = await fetchPublicStatsOnServer();

  return (
    <PremiumLandingContainer
      initialPublicStats={stats}
      initialStatsFetchedAt={fetchedAt}
    />
  );
}
