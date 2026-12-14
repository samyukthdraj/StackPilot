"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";
import { FILM_ANCHOR_PROGRESS } from "./film/constants";
import { attachMagneticButtons } from "./magnetic";

interface PremiumNavbarProps {
  onLoginClick: () => void;
  onRegisterClick: () => void;
}

export function PremiumNavbar({
  onLoginClick,
  onRegisterClick,
}: PremiumNavbarProps) {
  const navbarRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const { scrollTo } = useMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useGSAP(
    () => {
      const navbar = navbarRef.current;
      if (!navbar) return;

      const getFilmForcedTheme = (): "dark" | "cream" | null => {
        if (document.documentElement.dataset.filmActive !== "true") return null;
        const forced = document.documentElement.dataset.filmNavForced;
        if (forced === "dark" || forced === "cream") return forced;
        return null;
      };

      const applyScrolledState = (isScrolled: boolean) => {
        const forced = getFilmForcedTheme();
        const effectiveScrolled =
          forced === "dark" ? false : forced === "cream" ? true : isScrolled;
        navbar.classList.toggle("scrolled", effectiveScrolled);
        if (!navbar.classList.contains("menu-open")) {
          navbar.dataset.cursorTheme = effectiveScrolled ? "light" : "dark";
        }
      };

      applyScrolledState(window.scrollY > 50);

      const handleFilmNavState = () => {
        applyScrolledState(window.scrollY > 50);
      };
      window.addEventListener("film-nav-state", handleFilmNavState);

      ScrollTrigger.create({
        start: 50,
        end: "max",
        onEnter: () => applyScrolledState(true),
        onLeaveBack: () => applyScrolledState(false),
        onRefresh: (self) => applyScrolledState(self.isActive),
      });

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () =>
        attachMagneticButtons(navbar),
      );

      return () => {
        window.removeEventListener("film-nav-state", handleFilmNavState);
        navbar.classList.remove("scrolled");
        navbar.dataset.cursorTheme = "dark";
      };
    },
    { scope: navbarRef, dependencies: [pathname] },
  );

  // Measure navbar height with ResizeObserver and expose --nav-h + navHeightPx event
  useEffect(() => {
    const navbar = navbarRef.current;
    if (!navbar || typeof ResizeObserver === "undefined") return;

    const updateHeight = () => {
      const h = Math.round(navbar.getBoundingClientRect().height);
      if (h > 0) {
        document.documentElement.style.setProperty("--nav-h", `${h}px`);
        document.documentElement.dataset.navH = String(h);
        window.dispatchEvent(
          new CustomEvent("film-nav-height", { detail: { height: h } }),
        );
      }
    };

    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(navbar);
    return () => ro.disconnect();
  }, [pathname]);

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, []);

  // Prevent body scroll when mobile menu is open and keep cursor theme dark over overlay
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    const navbar = navbarRef.current;
    if (navbar) {
      navbar.dataset.cursorTheme =
        mobileMenuOpen || !navbar.classList.contains("scrolled")
          ? "dark"
          : "light";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const handleFeaturesClick = (e: React.MouseEvent) => {
    if (pathname === "/") {
      e.preventDefault();
      const filmFull = document.documentElement.dataset.filmFull === "true";
      const filmEl = document.getElementById("how-it-works");
      if (filmFull && filmEl) {
        const maxTravel = Math.max(0, filmEl.offsetHeight - window.innerHeight);
        scrollTo(
          filmEl.offsetTop + maxTravel * FILM_ANCHOR_PROGRESS.features,
          { duration: 1.8 },
        );
      } else {
        scrollTo("#features", { duration: 1.8 });
      }
    }
    setMobileMenuOpen(false);
  };

  const handleLogoClick = (e: React.MouseEvent) => {
    if (pathname === "/") {
      e.preventDefault();
      scrollTo(0);
    }
    setMobileMenuOpen(false);
  };

  return (
    <nav
      ref={navbarRef}
      className={`premium-navbar${mobileMenuOpen ? " menu-open" : ""}`}
      data-cursor-theme="dark"
    >
      <Link
        href="/"
        className="premium-logo flex items-center"
        style={{
          textDecoration: "none",
          zIndex: 1100,
          position: "relative",
        }}
        onClick={handleLogoClick}
      >
        StackPilot
      </Link>

      {/* Mobile Hamburger Button */}
      <button
        className={`premium-nav-hamburger${mobileMenuOpen ? " open" : ""}`}
        onClick={() => setMobileMenuOpen((v) => !v)}
        aria-label="Toggle navigation menu"
        aria-expanded={mobileMenuOpen}
      >
        <span />
        <span />
        <span />
      </button>

      <div className={`premium-nav-links${mobileMenuOpen ? " open" : ""}`}>
        <Link
          href="/#features"
          className="premium-nav-features hidden md:block"
          onClick={handleFeaturesClick}
        >
          Features
        </Link>
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            onRegisterClick();
          }}
          className="premium-btn-pill premium-nav-cta magnetic-btn"
          aria-label="Create a new account"
        >
          Get Started
        </button>
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            onLoginClick();
          }}
          className="premium-btn-pill premium-nav-login magnetic-btn"
          aria-label="Login to your account"
        >
          Login
        </button>
      </div>
    </nav>
  );
}
