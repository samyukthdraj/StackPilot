"use client";

import { useState, useEffect, useCallback, ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { authUtil } from "@/lib/api/auth";
import type { AuthModalMode } from "./auth-modal";
import { PremiumNavbar } from "./premium-navbar";
import { PremiumFooter } from "./premium-footer";

const AuthModal = dynamic(
  () => import("./auth-modal").then((mod) => mod.AuthModal),
  { ssr: false },
);

interface PremiumPageLayoutProps {
  children: ReactNode;
  hideFooter?: boolean;
}

export function PremiumPageLayout({
  children,
  hideFooter = false,
}: PremiumPageLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [authModal, setAuthModal] = useState<AuthModalMode>(null);
  const [hasOpenedModal, setHasOpenedModal] = useState(false);

  const openAuthModal = useCallback((mode: Exclude<AuthModalMode, null>) => {
    setHasOpenedModal(true);
    setAuthModal(mode);
  }, []);

  useEffect(() => {
    const handleOpenLogin = () => openAuthModal("login");
    const handleOpenRegister = () => openAuthModal("register");

    window.addEventListener("open-login", handleOpenLogin);
    window.addEventListener("open-register", handleOpenRegister);

    return () => {
      window.removeEventListener("open-login", handleOpenLogin);
      window.removeEventListener("open-register", handleOpenRegister);
    };
  }, [openAuthModal]);

  useEffect(() => {
    const authenticated = authUtil.isAuthenticated();

    if (!authenticated) {
      authUtil.clearAuth();
      document.documentElement.classList.remove("auth-redirecting");
      return;
    }

    if (pathname === "/") {
      router.replace("/dashboard");
    } else {
      document.documentElement.classList.remove("auth-redirecting");
    }

    return () => {
      document.documentElement.classList.remove("auth-redirecting");
    };
  }, [pathname, router]);

  const triggerLogin = () => {
    if (authUtil.isAuthenticated()) {
      router.push("/dashboard");
    } else {
      authUtil.clearAuth();
      openAuthModal("login");
    }
  };

  const triggerRegister = () => {
    if (authUtil.isAuthenticated()) {
      router.push("/dashboard");
    } else {
      authUtil.clearAuth();
      openAuthModal("register");
    }
  };

  return (
    <div className="premium-page">
      <PremiumNavbar
        onLoginClick={triggerLogin}
        onRegisterClick={triggerRegister}
      />

      {hasOpenedModal && (
        <AuthModal mode={authModal} onModeChange={setAuthModal} />
      )}

      {/* Main Content Rendered within Navbar and Footer bounds */}
      <main
        id="main"
        tabIndex={-1}
        className="flex-1 w-full flex flex-col relative"
      >
        {pathname !== "/" && (
          <div className="relative md:absolute top-0 md:top-24 left-0 md:left-12 z-50 px-4 pt-16 pb-2 md:pt-0 md:pb-0 md:px-0">
            <Link
              href="/"
              className="flex items-center text-sm font-medium text-gray-400 hover:text-[#f5c842] transition-colors bg-[#111]/80 px-4 py-2 rounded-full border border-white/10 backdrop-blur w-fit"
            >
              <svg
                className="w-4 h-4 mr-2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 19l-7-7m0 0l7-7m-7 7h18"
                />
              </svg>
              Back to Home
            </Link>
          </div>
        )}
        {children}
      </main>

      {!hideFooter && <PremiumFooter />}
    </div>
  );
}
