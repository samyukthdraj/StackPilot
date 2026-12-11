"use client";

import { useState, useEffect, useCallback, ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { X } from "lucide-react";
import { extractErrorMessage } from "@/lib/utils";
import { CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { authUtil } from "@/lib/api/auth";
import { PremiumNavbar } from "./premium-navbar";
import { PremiumFooter } from "./premium-footer";
import { FaGoogle, FaGithub, FaMicrosoft } from "react-icons/fa6";

const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z
      .string()
      .min(1, "Email is required")
      .email("Please enter a valid email"),
    password: z.string().min(1, "Password is required"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;
type AuthModalMode = "login" | "register" | null;

interface PremiumPageLayoutProps {
  children: ReactNode;
}

export function PremiumPageLayout({ children }: PremiumPageLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [authModal, setAuthModal] = useState<AuthModalMode>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const openAuthModal = useCallback(
    (mode: Exclude<AuthModalMode, null>) => {
      setError(null);
      if (mode === "login") {
        loginForm.reset({ email: "", password: "" });
      } else {
        registerForm.reset({
          name: "",
          email: "",
          password: "",
          confirmPassword: "",
        });
      }
      setAuthModal(mode);
    },
    [loginForm, registerForm],
  );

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

  const handleOAuth = (provider: string) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
    window.location.href = `${apiUrl}/auth/${provider}`;
  };

  const handleLogin = async (data: LoginForm) => {
    setIsLoading(true);
    setError(null);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
      const response = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(extractErrorMessage(errorData, "Invalid credentials"));
      }

      const jsonResponse = await response.json();
      const access_token =
        jsonResponse.data?.access_token || jsonResponse.access_token;
      authUtil.setToken(access_token);

      const profileResponse = await fetch(`${apiUrl}/auth/profile`, {
        headers: { Authorization: `Bearer ${access_token}` },
      });

      if (profileResponse.ok) {
        const profileJson = await profileResponse.json();
        const userData = profileJson.data || profileJson;
        authUtil.setUser(userData);
      }

      setAuthModal(null);
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (data: RegisterForm) => {
    setIsLoading(true);
    setError(null);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
      const response = await fetch(`${apiUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          name: data.name,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(extractErrorMessage(errorData, "Registration failed"));
      }

      openAuthModal("login");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Registration failed. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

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

  const renderOAuthButtons = () => (
    <div className="flex flex-col space-y-6 pt-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            Google
          </span>
          <Button
            variant="outline"
            size="icon"
            className="w-full h-12 bg-white/3 border-[#2a2a2a] hover:border-[#f5c842] hover:bg-white/8 transition-all duration-300 group"
            onClick={() => handleOAuth("google")}
            type="button"
            aria-label="Continue with Google"
          >
            <FaGoogle
              className="h-5 w-5 text-gray-400 group-hover:text-[#f5c842] transition-colors"
              aria-hidden="true"
            />
          </Button>
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            GitHub
          </span>
          <Button
            variant="outline"
            size="icon"
            className="w-full h-12 bg-white/3 border-[#2a2a2a] hover:border-[#f5c842] hover:bg-white/8 transition-all duration-300 group"
            onClick={() => handleOAuth("github")}
            type="button"
            aria-label="Continue with GitHub"
          >
            <FaGithub
              className="h-5 w-5 text-gray-400 group-hover:text-[#f5c842] transition-colors"
              aria-hidden="true"
            />
          </Button>
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            Microsoft
          </span>
          <Button
            variant="outline"
            size="icon"
            className="w-full h-12 bg-white/3 border-[#2a2a2a] hover:border-[#f5c842] hover:bg-white/8 transition-all duration-300 group"
            onClick={() => handleOAuth("microsoft")}
            type="button"
            aria-label="Continue with Microsoft"
          >
            <FaMicrosoft
              className="h-5 w-5 text-gray-400 group-hover:text-[#f5c842] transition-colors"
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-[#2a2a2a]" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-[#1a1a1a] px-3 text-gray-500 tracking-widest font-medium">
            Or continue with email
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="premium-page">
      <PremiumNavbar
        onLoginClick={triggerLogin}
        onRegisterClick={triggerRegister}
      />

      <Dialog
        open={authModal !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAuthModal(null);
            setError(null);
          }
        }}
      >
        <DialogContent
          data-lenis-prevent
          data-cursor-theme="dark"
          hideCloseButton
          overlayClassName="modal-overlay bg-black/70 z-[9998]"
          overlayProps={{ "data-cursor-theme": "dark" }}
          className="modal-card z-[9999] w-[calc(100%-2rem)] max-w-md max-h-[90vh] overflow-y-auto rounded-xl p-2 text-[#f5f0e8] sm:rounded-xl gap-0"
        >
          <DialogClose
            aria-label={
              authModal === "login"
                ? "Close login dialog"
                : "Close registration dialog"
            }
            className="absolute top-6 right-6 p-1 hover:bg-gray-800 rounded-full z-50 text-gray-400 hover:text-gray-200 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </DialogClose>

          <CardHeader className="space-y-4 pb-8">
            <div className="flex justify-center mb-2">
              <div
                className="premium-logo"
                style={{
                  fontSize: "32px",
                  fontWeight: 900,
                  color: "#f5f0e8",
                }}
              >
                StackPilot
              </div>
            </div>
            <DialogTitle className="text-2xl text-center font-bold text-[#f5f0e8]">
              {authModal === "login" ? "Welcome back" : "Create an account"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {authModal === "login"
                ? "Sign in with OAuth or your email and password."
                : "Create your StackPilot account with OAuth or email and password."}
            </DialogDescription>
            {renderOAuthButtons()}
          </CardHeader>

          {authModal === "login" && (
            <form
              onSubmit={loginForm.handleSubmit(handleLogin)}
              autoComplete="new-password"
              noValidate
            >
              <CardContent className="space-y-6">
                {error && (
                  <div
                    role="alert"
                    className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm"
                  >
                    {error}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="login-email" className="text-sm font-medium">
                    Email
                  </Label>
                  <Input
                    id="login-email"
                    {...loginForm.register("email", {
                      onChange: () => setError(null),
                    })}
                    type="email"
                    placeholder="you@example.com"
                    className="cursor-text"
                    autoComplete="email"
                    aria-invalid={Boolean(loginForm.formState.errors.email)}
                    aria-describedby={
                      loginForm.formState.errors.email
                        ? "login-email-error"
                        : undefined
                    }
                  />
                  {loginForm.formState.errors.email && (
                    <p
                      id="login-email-error"
                      className="text-sm text-red-400"
                      role="alert"
                    >
                      {loginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="login-password"
                    className="text-sm font-medium"
                  >
                    Password
                  </Label>
                  <Input
                    id="login-password"
                    {...loginForm.register("password", {
                      onChange: () => setError(null),
                    })}
                    type="password"
                    placeholder="••••••••"
                    className="cursor-text"
                    autoComplete="current-password"
                    aria-invalid={Boolean(loginForm.formState.errors.password)}
                    aria-describedby={
                      loginForm.formState.errors.password
                        ? "login-password-error"
                        : undefined
                    }
                  />
                  {loginForm.formState.errors.password && (
                    <p
                      id="login-password-error"
                      className="text-sm text-red-400"
                      role="alert"
                    >
                      {loginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex flex-col space-y-5 pt-2">
                <Button
                  type="submit"
                  className="w-full bg-accent hover:bg-accent/90 text-dark font-semibold"
                  disabled={isLoading}
                >
                  {isLoading ? "Logging in..." : "Login"}
                </Button>
                <p className="text-sm text-center text-gray-400">
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => openAuthModal("register")}
                    className="text-accent hover:text-accent/80 font-medium"
                  >
                    Sign up
                  </button>
                </p>
              </CardFooter>
            </form>
          )}

          {authModal === "register" && (
            <form
              onSubmit={registerForm.handleSubmit(handleRegister)}
              autoComplete="new-password"
              noValidate
            >
              <CardContent className="space-y-6">
                {error && (
                  <div
                    role="alert"
                    className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm"
                  >
                    {error}
                  </div>
                )}
                <div className="space-y-2">
                  <Label
                    htmlFor="register-name"
                    className="text-sm font-medium"
                  >
                    Full Name
                  </Label>
                  <Input
                    id="register-name"
                    {...registerForm.register("name", {
                      onChange: () => setError(null),
                    })}
                    type="text"
                    placeholder="John Doe"
                    className="cursor-text"
                    autoComplete="name"
                    aria-invalid={Boolean(registerForm.formState.errors.name)}
                    aria-describedby={
                      registerForm.formState.errors.name
                        ? "register-name-error"
                        : undefined
                    }
                  />
                  {registerForm.formState.errors.name && (
                    <p
                      id="register-name-error"
                      className="text-sm text-red-400"
                      role="alert"
                    >
                      {registerForm.formState.errors.name.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="register-email"
                    className="text-sm font-medium"
                  >
                    Email
                  </Label>
                  <Input
                    id="register-email"
                    {...registerForm.register("email", {
                      onChange: () => setError(null),
                    })}
                    type="email"
                    placeholder="you@example.com"
                    className="cursor-text"
                    autoComplete="email"
                    aria-invalid={Boolean(registerForm.formState.errors.email)}
                    aria-describedby={
                      registerForm.formState.errors.email
                        ? "register-email-error"
                        : undefined
                    }
                  />
                  {registerForm.formState.errors.email && (
                    <p
                      id="register-email-error"
                      className="text-sm text-red-400"
                      role="alert"
                    >
                      {registerForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="register-password"
                    className="text-sm font-medium"
                  >
                    Password
                  </Label>
                  <Input
                    id="register-password"
                    {...registerForm.register("password", {
                      onChange: () => setError(null),
                    })}
                    type="password"
                    placeholder="••••••••"
                    className="cursor-text"
                    autoComplete="new-password"
                    aria-invalid={Boolean(
                      registerForm.formState.errors.password,
                    )}
                    aria-describedby={
                      registerForm.formState.errors.password
                        ? "register-password-error"
                        : undefined
                    }
                  />
                  {registerForm.formState.errors.password && (
                    <p
                      id="register-password-error"
                      className="text-sm text-red-400"
                      role="alert"
                    >
                      {registerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="register-confirm-password"
                    className="text-sm font-medium"
                  >
                    Confirm Password
                  </Label>
                  <Input
                    id="register-confirm-password"
                    {...registerForm.register("confirmPassword", {
                      onChange: () => setError(null),
                    })}
                    type="password"
                    placeholder="••••••••"
                    className="cursor-text"
                    autoComplete="new-password"
                    aria-invalid={Boolean(
                      registerForm.formState.errors.confirmPassword,
                    )}
                    aria-describedby={
                      registerForm.formState.errors.confirmPassword
                        ? "register-confirm-password-error"
                        : undefined
                    }
                  />
                  {registerForm.formState.errors.confirmPassword && (
                    <p
                      id="register-confirm-password-error"
                      className="text-sm text-red-400"
                      role="alert"
                    >
                      {registerForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex flex-col space-y-5 pt-2">
                <Button
                  type="submit"
                  className="w-full bg-accent hover:bg-accent/90 text-dark font-semibold"
                  disabled={isLoading}
                >
                  {isLoading ? "Creating..." : "Create Account"}
                </Button>
                <p className="text-sm text-center text-gray-400">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => openAuthModal("login")}
                    className="text-accent hover:text-accent/80 font-medium"
                  >
                    Login
                  </button>
                </p>
              </CardFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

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

      <PremiumFooter />
    </div>
  );
}
