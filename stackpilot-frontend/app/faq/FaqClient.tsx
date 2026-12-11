"use client";

import { PremiumPageLayout } from "@/components/landing/premium-page-layout";
import { usePublicStats } from "@/lib/hooks/use-public-stats";

export default function FaqClient() {
  const { data: stats } = usePublicStats();

  const freeTierAnswer = stats
    ? `Yes — the Basic plan is free and currently includes ${stats.limits.dailyResumeScans} resume scans per day and up to ${stats.limits.freeTierSavedJobs} saved jobs (PDF uploads up to 5MB). A Pro Copilot tier is planned for future release.`
    : "Yes — the Basic plan is free within daily free-tier limits on resume scans and saved jobs (PDF uploads up to 5MB). A Pro Copilot tier is planned for future release.";

  const faqs = [
    {
      q: "How does ATS scoring work?",
      a: "StackPilot extracts selectable text from your PDF resume and uses the Google Gemini API to evaluate structure, skills, projects, experience relevance, keyword density, and action verbs across 6 weighted categories, returning feedback and suggestions.",
    },
    {
      q: "Is StackPilot truly free?",
      a: freeTierAnswer,
    },
    {
      q: "How do you source your jobs?",
      a: "We aggregate developer job postings across 3 connected job sources — JSearch, Adzuna, and Arbeitnow — so synced roles can be filtered and scored against your resume.",
    },
    {
      q: "Can I use multiple resumes?",
      a: "Yes. You can upload multiple base resumes, set a primary resume, and match against job listings in your dashboard.",
    },
    {
      q: "How is my account and resume data handled?",
      a: "Account and resume records are stored in PostgreSQL with bcrypt password hashing, JWT authentication, and optional Google, GitHub, or Microsoft OAuth sign-in. Resume text is sent to Google's Gemini API for parsing and ATS scoring.",
    },
  ];

  return (
    <PremiumPageLayout>
      <section className="pt-4 md:pt-32 pb-20 px-4 md:px-8 max-w-4xl mx-auto relative z-10 text-white flex flex-col items-center">
        <h1 className="text-4xl md:text-5xl font-bold mb-12 text-center text-[#f5f0e8]">
          Frequently Asked Questions
        </h1>
        <div className="w-full space-y-6">
          {faqs.map((faq) => (
            <div
              key={faq.q}
              className="bg-[#111] border border-white/10 p-6 rounded-xl text-left hover:border-white/20 transition-colors"
            >
              <h2 className="text-xl font-bold text-[#f5c842] mb-3">{faq.q}</h2>
              <p className="text-gray-400 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>
    </PremiumPageLayout>
  );
}
