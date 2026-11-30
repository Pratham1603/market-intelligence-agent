"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FirebaseError } from "firebase/app";
import { useAuth } from "@/lib/auth-context";
import { BrandLogo, BrandLogoWhite } from "./BrandLogo";
import { MosaicBackground } from "./MosaicBackground";

const FEATURES = [
  "Deep research across the live web",
  "Evidence verified, contradictions flagged",
  "Typed decisions with confidence & impact",
];

function friendlyError(err: unknown): string {
  if (err instanceof FirebaseError) {
    switch (err.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Incorrect email or password.";
      case "auth/email-already-in-use":
        return "An account with this email already exists.";
      case "auth/weak-password":
        return "Password should be at least 6 characters.";
      case "auth/invalid-email":
        return "That doesn't look like a valid email.";
      case "auth/popup-closed-by-user":
        return "Google sign-in was cancelled.";
      case "auth/operation-not-allowed":
        return "This sign-in method isn't enabled in Firebase yet.";
      default:
        return err.message.replace("Firebase: ", "");
    }
  }
  return "Something went wrong. Please try again.";
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { signIn, signUp, signInWithGoogle } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSignup = mode === "signup";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isSignup) {
        await signUp(email, password, name.trim() || undefined);
      } else {
        await signIn(email, password);
      }
      router.push("/app");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      router.push("/app");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Brand panel with living 21st.dev pixel mosaic */}
      <MosaicBackground
        scene="columns"
        interactive={true}
        showRuler={false}
        className="relative hidden lg:flex flex-col justify-between p-12 text-white bg-[#0a1033]"
      >
        <div className="flex flex-col justify-between h-full min-h-[640px] relative z-20">
          <div className="flex items-center justify-between">
            <BrandLogoWhite />
          </div>

          {/* Black box card referencing the 21st.dev stage prompt card */}
          <div className="my-auto w-full max-w-lg">
            <div
              className="rounded-xl p-3 sm:p-4 text-left backdrop-blur-md"
              style={{
                background: "rgba(11, 13, 19, 0.94)",
                boxShadow: "0 0 0 6px rgba(255, 255, 255, 0.22), 0 30px 60px -24px rgba(12, 20, 80, 0.65)",
              }}
            >
              <div className="flex items-center justify-between px-2 pb-2.5 text-xs text-white/60">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-wide text-white/80">
                  <span className="h-1.5 w-1.5 rounded-[1px] bg-blue-500 inline-block" />
                  Autonomous Research
                </span>
                <span className="font-mono text-[10px] text-white/50 tracking-wider uppercase">
                  Gemini 1.5 · Laya AI
                </span>
              </div>

              <div className="rounded-lg border border-white/12 bg-[#07080c]/85 p-5 sm:p-6 transition-colors">
                <h2 className="font-serif text-2xl sm:text-[27px] font-normal leading-tight tracking-tight text-white">
                  Know what changed, the moment it matters.
                </h2>
                <p className="mt-2.5 text-white/80 text-[13.5px] leading-relaxed">
                  Ask any market question. Autonomous agents research the web, verify the evidence, and
                  deliver a sourced intelligence report with impact and recommended actions.
                </p>

                <ul className="space-y-2.5 pt-4 mt-4 border-t border-white/10">
                  {FEATURES.map((f) => (
                    <li key={f} className="flex items-center gap-2.5 text-white/85 text-[13px]">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-blue-400">
                        <svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between pt-3.5 mt-3.5 border-t border-white/10">
                  <div className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-white/80">
                    <span>Deep Research</span>
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </div>
                  <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-white/10 text-white/90">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 7-7 7 7" />
                      <path d="M12 19V5" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="text-white/60 text-xs font-mono">
            POWERED BY GOOGLE GEMINI 1.5 · CONTEXT.DEV · LAYA AI
          </p>
        </div>
      </MosaicBackground>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6 sm:p-12 bg-canvas">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface/90 p-8 shadow-sm backdrop-blur-xs">
          <div className="lg:hidden mb-8">
            <BrandLogo />
          </div>

          <h2 className="font-serif text-2xl font-normal tracking-tight text-ink">
            {isSignup ? "Create your account" : "Welcome back"}
          </h2>
          <p className="mt-1.5 text-muted text-[15px]">
            {isSignup
              ? "Start researching in under a minute."
              : "Sign in to continue your research."}
          </p>

          <button
            onClick={handleGoogle}
            disabled={busy}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-[15px] font-medium text-ink-soft transition hover:bg-surface-2 disabled:opacity-60"
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-faint text-sm">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignup && (
              <Field
                label="Name"
                type="text"
                value={name}
                onChange={setName}
                placeholder="Jane Doe"
                autoComplete="name"
              />
            )}
            <Field
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="you@company.com"
              autoComplete="email"
              required
            />
            <Field
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
            />

            {error && (
              <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="brand-gradient w-full rounded-xl px-4 py-2.5 text-[15px] font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            >
              {busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-[15px] text-muted">
            {isSignup ? "Already have an account? " : "New here? "}
            <Link
              href={isSignup ? "/login" : "/signup"}
              className="font-medium text-brand hover:text-brand-600"
            >
              {isSignup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  type,
  value,
  onChange,
  placeholder,
  autoComplete,
  required,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-soft">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none transition placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
      />
    </label>
  );
}



function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}
