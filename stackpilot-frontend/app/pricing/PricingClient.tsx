"use client";

import { PremiumPageLayout } from "@/components/landing/premium-page-layout";
import { usePublicStats } from "@/lib/hooks/use-public-stats";
import { Check, Sparkles } from "lucide-react";

export default function PricingClient() {
  const { data: stats } = usePublicStats();

  const basicFeatures = [
    stats
      ? `${stats.limits.dailyResumeScans} Free Resume Scans per Day`
      : "Free Daily Resume Scans (per free-tier quota)",
    stats
      ? `Up to ${stats.limits.freeTierSavedJobs} Saved Jobs`
      : "Saved Jobs Tracking (per free-tier quota)",
    "Gemini AI PDF Resume Parsing (up to 5MB)",
    "6-Category ATS Score & Actionable Suggestions",
    "Weighted Job Matching Across 3 Live Job Sources",
  ];

  const proFeatures = [
    "Everything in Basic Access",
    "Higher daily resume scan and saved job limits (planned)",
    "Additional AI career workflow tools (planned)",
  ];

  return (
    <PremiumPageLayout>
      <section className="pt-4 md:pt-32 pb-20 px-4 md:px-8 max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-16 space-y-4">
          <div className="inline-block px-3 py-1 rounded-full bg-[#f5c842]/10 border border-[#f5c842]/20 text-[#f5c842] text-sm font-semibold mb-2">
            Pricing
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-[#f5f0e8]">
            Simple plans built around real usage limits
          </h1>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Start free on the Basic plan to parse your resume, review your 6-category ATS score, and match against synced developer jobs.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {/* Free Tier */}
          <div className="p-px rounded-2xl bg-linear-to-br from-white/10 to-transparent">
            <div className="h-full bg-[#111111] rounded-2xl p-8 flex flex-col">
              <h2 className="text-2xl font-bold text-white mb-2">Basic Access</h2>
              <p className="text-gray-400 mb-6">
                Everything live in StackPilot today with transparent free-tier limits.
              </p>
              <div className="text-4xl font-bold text-white mb-6">
                $0<span className="text-lg text-gray-400 font-normal">/mo</span>
              </div>
              <ul className="space-y-4 mb-8 flex-1">
                {basicFeatures.map((feature) => (
                  <li key={feature} className="flex items-center text-gray-300">
                    <Check
                      className="w-5 h-5 text-[#f5c842] mr-3 shrink-0"
                      aria-hidden="true"
                    />
                    {feature}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent("open-register"))
                }
                className="w-full py-3 rounded-lg border border-white/10 hover:bg-white/5 transition-colors text-white font-medium"
              >
                Scan my resume free
              </button>
            </div>
          </div>

          {/* Pro Tier */}
          <div className="p-px rounded-2xl bg-linear-to-br from-[#f5c842]/50 to-[#f5c842]/10 relative shadow-[0_0_50px_-12px_rgba(245,200,66,0.2)] transform md:-translate-y-4">
            <div className="h-full bg-linear-to-b from-[#1a1814] to-[#111111] rounded-2xl p-8 flex flex-col relative overflow-hidden">
              <div className="absolute top-4 right-4">
                <span className="bg-[#f5c842] text-[#111] text-xs font-bold px-3 py-1 rounded-full flex items-center shadow-lg">
                  <Sparkles className="w-3 h-3 mr-1" aria-hidden="true" />
                  COMING SOON
                </span>
              </div>
              <h2 className="text-2xl font-bold text-[#f5c842] mb-2">Pro Copilot</h2>
              <p className="text-gray-400 mb-6">
                Planned expansion tier with higher limits — no billing integration is active yet.
              </p>
              <div className="text-4xl font-bold text-white mb-6">
                Coming Soon
              </div>
              <ul className="space-y-4 mb-8 flex-1">
                {proFeatures.map((feature) => (
                  <li key={feature} className="flex items-center text-gray-300">
                    <Check
                      className="w-5 h-5 text-[#f5c842] mr-3 shrink-0"
                      aria-hidden="true"
                    />
                    {feature}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled
                className="w-full py-3 rounded-lg bg-[#f5c842]/75 text-[#0d0d0d] font-medium cursor-not-allowed"
              >
                Coming Soon
              </button>
            </div>
          </div>
        </div>
      </section>
    </PremiumPageLayout>
  );
}
