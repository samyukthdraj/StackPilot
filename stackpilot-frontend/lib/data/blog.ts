export type Section = {
  heading?: string;
  body: string;
  quote?: string;
  code?: string;
};

export type BlogPost = {
  slug: string;
  title: string;
  date: string;
  category: string;
  readTime: string;
  author: string;
  excerpt: string;
  sections: Section[];
};

export const blogPosts: BlogPost[] = [
  {
    slug: "defeating-ats-filter-oss",
    title: "Defeating the ATS Filter in 2026: What Developers Need to Know",
    date: "April 2, 2026",
    category: "Guides",
    readTime: "5 min read",
    author: "StackPilot Engineering",
    excerpt:
      "Automated Applicant Tracking Systems filter many resumes before a human reads them. Here is how StackPilot's AI-powered ATS scorer evaluates your resume.",
    sections: [
      {
        body: `If you've ever submitted a polished resume and heard nothing back, chances are you ran into an automated parser before reaching a human reviewer. Many applications are screened or ranked down by <strong>Applicant Tracking Systems (ATS)</strong> before a recruiter or hiring manager ever opens them. For developers, this is particularly frustrating: the people who build software are being filtered by brittle parsing software.`,
      },
      {
        heading: "What Exactly Is an ATS?",
        body: `An Applicant Tracking System is software used by companies to manage incoming applications. When you submit your resume through a job board or career portal, an ATS extracts your PDF into structured fields and scores it against the role's requirements.
        <br/><br/>
        Traditional rule-based parsers struggle with multi-column layouts, tables, decorative fonts, text inside headers/footers, and non-standard section titles. A resume that looks polished visually can lose key content during text extraction.`,
      },
      {
        heading: "How StackPilot's ATS Scorer Works",
        body: `StackPilot approaches evaluation transparently. When you upload a selectable PDF resume (up to 5MB), our backend extracts text with pdfjs-dist and uses the <strong>Gemini API</strong> to parse structured sections and score the document objectively.
        <br/><br/>
        Your overall ATS score (0–100) is calculated as a weighted sum across <strong>6 categories</strong>:`,
        code: `Skill Match           → 40% weight
Project Strength      → 20% weight
Experience Relevance  → 15% weight
Resume Structure      → 10% weight
Keyword Density       → 10% weight
Action Verbs          →  5% weight
──────────────────────────────────
Total Score           →  0–100`,
      },
      {
        heading: "What You Can Do Right Now",
        body: `Here are concrete changes that consistently improve ATS extraction quality and clarity:
        <br/><br/>
        <ul style="padding-left:24px; list-style: disc; margin-bottom: 20px; line-height: 2;">
          <li><strong>Use a single-column layout.</strong> Multi-column PDFs can scramble reading order during text extraction. A single-column flow is parsed reliably.</li>
          <li><strong>Use standard section headers.</strong> Label sections cleanly as "Experience", "Education", "Skills", and "Projects" so parsers map fields accurately.</li>
          <li><strong>Mirror keywords from the job description.</strong> Match exact stack names (such as "TypeScript" or "Kubernetes") alongside plain context rather than relying solely on shorthand.</li>
          <li><strong>Keep contact details in the main body.</strong> Avoid hiding contact info or skills inside complex header boxes, tables, or images.</li>
          <li><strong>Lead bullets with strong action verbs.</strong> Open experience bullet points with specific past-tense verbs such as "Architected", "Deployed", or "Reduced" — our Action Verbs category scores how consistently bullets start with active phrasing.</li>
        </ul>
        Run your resume through StackPilot's free ATS scan to inspect your breakdown across all six categories alongside strengths and concrete suggestions.`,
        quote: `"Automated screening filters catch formatting and keyword gaps long before a human review — check your score and gaps before you apply."`,
      },
      {
        heading: "Skill Gap Identification",
        body: `When matching your resume against job listings, StackPilot surfaces matched skills alongside missing skills mentioned in the posting. That lets you immediately see which experience or technologies need clearer representation before your next application.`,
      },
    ],
  },
  {
    slug: "why-contributing-matters",
    title:
      "Why Developer Job Searching Takes So Much Manual Effort — and How to Fix It",
    date: "March 28, 2026",
    category: "Insights",
    readTime: "4 min read",
    author: "StackPilot Team",
    excerpt:
      "Sorting through generic job boards takes hours of repetitive filtering. StackPilot's weighted matching algorithm helps prioritize roles where your experience already fits.",
    sections: [
      {
        body: `Developer job searching is paradoxically harder even with more platforms than ever before. There are more listings and filters across dozens of sites, yet finding genuinely relevant engineering roles still demands substantial manual reading and comparison. For a working developer, vetting listings after work quickly becomes a second job.`,
      },
      {
        heading: "The Problem with Generic Job Boards",
        body: `Traditional job boards rely on manual keyword searches. You enter a broad title like "Senior Backend Engineer", pick a region, and get pages of loosely sorted results — leaving all the qualification filtering up to you.
        <br/><br/>
        Many results require core tools you do not use or target a different seniority level. Reading through dozens of long descriptions just to check overlap wastes valuable energy before you even submit a tailored application.`,
        quote: `"Poor role-to-resume matching leads to wasted applications. StackPilot was built to make skill and title alignment visible upfront."`,
      },
      {
        heading: "How StackPilot's Matching Algorithm Works",
        body: `StackPilot syncs developer listings from <strong>JSearch, Adzuna, and Arbeitnow</strong> across supported regions. For your active resume, our matching engine computes a 0–100 score per job using the formula in <code>JobMatchingService</code>:`,
        code: `Match Score Breakdown:
─────────────────────────────
  Experience Relevance  50%
  Skill Match           30%
  Keyword Score         15%
  Job Recency            5%
─────────────────────────────
Note: Roles scoring below 20% on Experience Relevance
receive a 50% penalty on total score.
Total Score:           0–100%`,
      },
      {
        heading: "Ranked, Filterable Matches",
        body: `Instead of starting from scratch on every job board, StackPilot's match feed scores roles against your parsed skills and experience titles and lets you filter by country, salary, job type, and posting recency. Each card surfaces both matched skills and missing skills so you know where you stand immediately.`,
      },
      {
        heading: "Application Tracking — Built In",
        body: `StackPilot also includes a lightweight saved-jobs and application tracker. Bookmark promising openings within your tier limit, record application status, attach notes, and review how your ATS scores change as you refine your resume.`,
      },
    ],
  },
  {
    slug: "stackpilot-open-core",
    title: "StackPilot 1.0: What We Built, How We Built It, and What's Next",
    date: "March 15, 2026",
    category: "Company Updates",
    readTime: "3 min read",
    author: "Samyukth Dharmarajan, Founder",
    excerpt:
      "A technical look at StackPilot's architecture — our AI-powered career intelligence platform built end to end in TypeScript.",
    sections: [
      {
        body: `StackPilot is live at <a href="https://stackpilot-jext.onrender.com" target="_blank" rel="noopener noreferrer" style="color:#f5c842;text-decoration:underline;">stackpilot-jext.onrender.com</a>. Here is a transparent overview of the stack running in production and what is planned next.`,
      },
      {
        heading: "The Stack",
        body: `StackPilot is a TypeScript full-stack application:`,
        code: `Frontend:
  Next.js 16 (App Router) + React 19
  TypeScript (strict mode)
  Tailwind CSS v4 + Radix UI
  GSAP + Lenis (scroll & animation)
  TanStack Query + Zustand (state)
  React Hook Form + Zod (validation)
  Recharts (data visualization)

Backend:
  NestJS 11 + TypeScript (strict mode)
  PostgreSQL on Neon (serverless) + TypeORM
  JWT + Passport + OAuth (Google, GitHub, Microsoft)
  Gemini API (AI resume parsing & ATS scoring)
  JSearch, Adzuna & Arbeitnow APIs (live job sync)
  Nodemailer + Handlebars (email)
  @nestjs/schedule (cron jobs)`,
      },
      {
        heading: "What Is Live Today",
        body: `StackPilot ships a complete end-to-end developer workflow:
        <br/><br/>
        <ul style="padding-left:24px; list-style: disc; margin-bottom: 20px; line-height: 2.2;">
          <li><strong>Authentication</strong> — JWT auth with bcrypt password hashing and Google, GitHub, and Microsoft OAuth, backed by class-validator and Zod input validation.</li>
          <li><strong>Resume parsing</strong> — PDF upload (up to 5MB) extracted via pdfjs-dist and structured through the Gemini API for skills, experience, education, and projects.</li>
          <li><strong>ATS scoring</strong> — A 0–100 weighted score across 6 categories (40/20/15/10/10/5) with plain-English feedback, strengths, and actionable suggestions.</li>
          <li><strong>Job matching</strong> — 50/30/15/5 weighted scoring (experience, skills, description keywords, recency) against jobs synced from JSearch, Adzuna, and Arbeitnow.</li>
          <li><strong>Saved jobs & tracker</strong> — Save target postings, track application status, add notes, and monitor usage limits.</li>
          <li><strong>Email notifications</strong> — Welcome messages, password resets, job match alerts, and scheduled digests via Nodemailer + Handlebars.</li>
          <li><strong>Admin dashboard</strong> — User management, job sync triggers, and platform analytics.</li>
          <li><strong>Responsive interface</strong> — Built with Tailwind CSS v4, Radix UI primitives, GSAP, and Lenis.</li>
        </ul>`,
      },
      {
        heading: "What's Planned Next",
        body: `Future roadmap areas under consideration:
        <br/><br/>
        <strong>Quality & Platform Hardening:</strong> Expanded end-to-end test coverage, tighter validation, and UX refinements across desktop and mobile.
        <br/><br/>
        <strong>Pro Copilot Tier (Coming Soon):</strong> Higher daily limits and optional expanded career workflow tools once billing infrastructure is ready.
        <br/><br/>
        <strong>Broader Tooling:</strong> Multi-language resume evaluation, additional job sources, and deeper tailoring workflows.`,
        quote: `"We're building practical developer career tooling around clarity first: transparent weights, explicit skill gaps, and clear limits."`,
      },
    ],
  },
];

export const blogContent: Record<string, BlogPost> = blogPosts.reduce(
  (acc, post) => {
    acc[post.slug] = post;
    return acc;
  },
  {} as Record<string, BlogPost>,
);
