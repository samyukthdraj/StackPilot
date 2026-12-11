"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { FaGoogle, FaGithub, FaMicrosoft } from "react-icons/fa6";
import { extractErrorMessage } from "@/lib/utils";
import { authUtil } from "@/lib/api/auth";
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

export type AuthModalMode = "login" | "register" | null;

interface AuthModalProps {
  mode: AuthModalMode;
  onModeChange: (mode: AuthModalMode) => void;
}

export function AuthModal({ mode, onModeChange }: AuthModalProps) {
  const router = useRouter();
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

  const switchMode = (nextMode: Exclude<AuthModalMode, null>) => {
    setError(null);
    if (nextMode === "login") {
      loginForm.reset({ email: "", password: "" });
    } else {
      registerForm.reset({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
    }
    onModeChange(nextMode);
  };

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

      onModeChange(null);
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

      switchMode("login");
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

  const renderOAuthButtons = () => (
    <div className="flex flex-col space-y-6 pt-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] text-[#a0a0a0] uppercase tracking-widest font-bold">
            Google
          </span>
          <Button
            variant="outline"
            size="icon"
            className="w-full h-12 bg-white/3 border-[#2a2a2a] hover:border-[#f5c842] hover:bg-white/8 transition-colors duration-300 group"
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
          <span className="text-[10px] text-[#a0a0a0] uppercase tracking-widest font-bold">
            GitHub
          </span>
          <Button
            variant="outline"
            size="icon"
            className="w-full h-12 bg-white/3 border-[#2a2a2a] hover:border-[#f5c842] hover:bg-white/8 transition-colors duration-300 group"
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
          <span className="text-[10px] text-[#a0a0a0] uppercase tracking-widest font-bold">
            Microsoft
          </span>
          <Button
            variant="outline"
            size="icon"
            className="w-full h-12 bg-white/3 border-[#2a2a2a] hover:border-[#f5c842] hover:bg-white/8 transition-colors duration-300 group"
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
          <span className="bg-[#1a1a1a] px-3 text-[#a0a0a0] tracking-widest font-medium">
            Or continue with email
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <Dialog
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open) {
          setError(null);
          loginForm.reset({ email: "", password: "" });
          registerForm.reset({
            name: "",
            email: "",
            password: "",
            confirmPassword: "",
          });
          onModeChange(null);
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
            mode === "login"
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
            {mode === "login" ? "Welcome back" : "Create an account"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {mode === "login"
              ? "Sign in with OAuth or your email and password."
              : "Create your StackPilot account with OAuth or email and password."}
          </DialogDescription>
          {renderOAuthButtons()}
        </CardHeader>

        {mode === "login" && (
          <form
            onSubmit={loginForm.handleSubmit(handleLogin)}
            autoComplete="new-password"
            noValidate
          >
            <CardContent className="space-y-6">
              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm"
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
                  onClick={() => switchMode("register")}
                  className="text-accent hover:text-accent/80 font-medium"
                >
                  Sign up
                </button>
              </p>
            </CardFooter>
          </form>
        )}

        {mode === "register" && (
          <form
            onSubmit={registerForm.handleSubmit(handleRegister)}
            autoComplete="new-password"
            noValidate
          >
            <CardContent className="space-y-6">
              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm"
                >
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="register-name" className="text-sm font-medium">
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
                  onClick={() => switchMode("login")}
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
  );
}
