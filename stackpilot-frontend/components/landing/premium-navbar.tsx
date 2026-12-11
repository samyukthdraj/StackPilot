"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";
import { attachMagneticButtons } from "./magnetic";

interface PremiumNavbarProps {
  onLoginClick: () => void;
  onRegisterClick: () => void;
}

function isLightBackground(color: string): boolean {
  const rgb = color.match(/\d+/g);
  if (!rgb || rgb.length < 3) return false;
  const brightness =
    (parseInt(rgb[0], 10) * 299 +
      parseInt(rgb[1], 10) * 587 +
      parseInt(rgb[2], 10) * 114) /
    1000;
  return brightness > 128;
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

      const sections = gsap.utils.toArray<HTMLElement>("section");
      sections.forEach((section) => {
        const isLightSection = isLightBackground(
          window.getComputedStyle(section).backgroundColor,
        );

        ScrollTrigger.create({
          trigger: section,
          start: "top 80px",
          end: "bottom 80px",
          onEnter: () => {
            navbar.classList.toggle("scrolled", isLightSection);
            if (!navbar.classList.contains("menu-open")) {
              navbar.dataset.cursorTheme = isLightSection ? "light" : "dark";
            }
          },
          onEnterBack: () => {
            navbar.classList.toggle("scrolled", isLightSection);
            if (!navbar.classList.contains("menu-open")) {
              navbar.dataset.cursorTheme = isLightSection ? "light" : "dark";
            }
          },
        });
      });

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () =>
        attachMagneticButtons(navbar),
      );

      return () => {
        navbar.classList.remove("scrolled");
        navbar.dataset.cursorTheme = "dark";
      };
    },
    { scope: navbarRef, dependencies: [pathname] },
  );

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, []);

  // Prevent body scroll when mobile menu is open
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
      scrollTo("#features");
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
          className="premium-btn-pill premium-btn-outline magnetic-btn ml-4"
          aria-label="Create a new account"
        >
          Get Started
        </button>
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            onLoginClick();
          }}
          className="premium-btn-pill premium-btn-light magnetic-btn"
          aria-label="Login to your account"
        >
          Login
        </button>
      </div>
    </nav>
  );
}
