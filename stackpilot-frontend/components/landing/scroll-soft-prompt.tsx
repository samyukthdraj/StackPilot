"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { authUtil } from "@/lib/api/auth";

const DISMISSED_KEY = "stackpilot_soft_prompt_dismissed";

interface ScrollSoftPromptProps {
  onAction: () => void;
}

export function ScrollSoftPrompt({ onAction }: ScrollSoftPromptProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (authUtil.isAuthenticated()) return;

    try {
      if (sessionStorage.getItem(DISMISSED_KEY) === "1") return;
    } catch {
      return;
    }

    const checkScroll = () => {
      const scrollableHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (scrollableHeight <= 0) return;

      const progress = window.scrollY / scrollableHeight;
      if (progress >= 0.6) {
        setVisible(true);
        window.removeEventListener("scroll", checkScroll);
      }
    };

    checkScroll();
    window.addEventListener("scroll", checkScroll, { passive: true });
    return () => window.removeEventListener("scroll", checkScroll);
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Free resume scan prompt"
      data-cursor-theme="dark"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[990] w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-[#f5c842]/35 bg-[#1a1a1a]/95 px-5 py-4 text-[#f5f0e8] shadow-2xl backdrop-blur-md animate-in"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <p className="text-sm leading-snug text-[#f5f0e8] pr-6 sm:pr-0">
          Ready to check your resume across 6 ATS categories and match live
          developer jobs?
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              handleDismiss();
              onAction();
            }}
            className="rounded-full bg-[#f5c842] px-4 py-2 text-xs font-semibold text-[#0d0d0d] hover:bg-[#d4a832] transition-colors"
          >
            Scan my resume free
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss scan prompt"
            className="rounded-full p-1.5 text-gray-400 hover:bg-white/10 hover:text-[#f5f0e8] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
