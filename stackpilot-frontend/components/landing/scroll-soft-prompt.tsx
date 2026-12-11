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

    const overlapsHeading = () => {
      const cardTop = window.innerHeight - 160;
      const cardLeft = Math.max(20, window.innerWidth - 380);
      const headings = document.querySelectorAll<HTMLElement>("h1, h2, h3");
      for (const h of headings) {
        const rect = h.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (
          rect.right > cardLeft &&
          rect.left < window.innerWidth - 16 &&
          rect.bottom > cardTop &&
          rect.top < window.innerHeight - 16
        ) {
          return true;
        }
      }
      return false;
    };

    const evaluateVisibility = (explicitFilmProgress?: number) => {
      const filmActive = document.documentElement.dataset.filmActive === "true";
      const filmEl = document.getElementById("how-it-works");
      const filmProgress =
        explicitFilmProgress ??
        Number(document.documentElement.dataset.filmProgress ?? "0");

      if (filmActive && filmProgress < 0.999) {
        setVisible(false);
        return;
      }

      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (maxScrollY <= 0) {
        setVisible(false);
        return;
      }

      let ratioBelow = window.scrollY / maxScrollY;
      if (filmEl) {
        const filmEndY = Math.max(
          0,
          filmEl.offsetTop + filmEl.offsetHeight - window.innerHeight,
        );
        const remainingScroll = maxScrollY - filmEndY;
        if (window.scrollY < filmEndY) {
          setVisible(false);
          return;
        }
        ratioBelow =
          remainingScroll > 0
            ? (window.scrollY - filmEndY) / remainingScroll
            : 0;
      }

      setVisible(ratioBelow >= 0.6 && !overlapsHeading());
    };

    const handleScroll = () => evaluateVisibility();
    const handleFilmState = (e: Event) => {
      const detail = (e as CustomEvent<{ progress?: number }>).detail;
      evaluateVisibility(detail?.progress);
    };

    evaluateVisibility();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("film-nav-state", handleFilmState);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("film-nav-state", handleFilmState);
    };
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
      className="fixed bottom-5 right-5 z-[990] w-[calc(100%-2.5rem)] max-w-[360px] rounded-xl border border-[#f5c842]/35 bg-[#1a1a1a]/95 px-4 py-3.5 text-[#f5f0e8] shadow-2xl backdrop-blur-md animate-in"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs leading-relaxed text-[#f5f0e8]">
            Ready to score your resume across 6 ATS categories and match live
            developer jobs?
          </p>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss scan prompt"
            className="rounded-full p-1 text-gray-400 hover:bg-white/10 hover:text-[#f5f0e8] transition-colors shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              handleDismiss();
              onAction();
            }}
            className="rounded-full bg-[#f5c842] px-4 py-1.5 text-xs font-semibold text-[#0d0d0d] hover:bg-[#d4a832] transition-colors"
          >
            Scan my resume free
          </button>
        </div>
      </div>
    </div>
  );
}
