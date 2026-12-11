"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useMotion } from "@/components/providers/motion-provider";

export function PageTransition() {
  const pathname = usePathname();
  const { prefersReducedMotion } = useMotion();

  useEffect(() => {
    if (prefersReducedMotion) {
      document.body.style.opacity = "1";
      document.body.style.transition = "";
      return;
    }

    // Smooth fade in on page load
    document.body.style.opacity = "0";

    const rafId = requestAnimationFrame(() => {
      document.body.style.transition = "opacity 0.3s ease-in-out";
      document.body.style.opacity = "1";
    });

    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.transition = "";
    };
  }, [pathname, prefersReducedMotion]);

  return null;
}
