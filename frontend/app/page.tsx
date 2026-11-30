"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import TesselAgentLanding, {
  type TslNavItem,
  type TslProblem,
  type TslSolution,
  type TslStat,
  type TslHero,
  type TslCta,
  type TslFooter,
  type TslLogo,
} from "@/components/TesselLanding";
import { BrandLogo } from "@/components/BrandLogo";

export default function LandingHomePage() {
  const router = useRouter();
  const { user } = useAuth();

  const nav: TslNavItem[] = useMemo(
    () => [
      {
        label: "Search Modes",
        items: [
          {
            label: "Deep Research",
            description: "Autonomous multi-turn investigation with atomic evidence & Laya decision analysis.",
            href: user ? "/app" : "/login",
          },
          {
            label: "Fast Web Search",
            description: "Sub-3-second targeted search answering factual questions directly.",
            href: user ? "/app" : "/login",
          },
          {
            label: "Company Focus",
            description: "Deep dive into official documentation, brand releases, and pricing changes.",
            href: user ? "/app" : "/login",
          },
          {
            label: "Market Analysis",
            description: "Competitive landscape breakdown, vendor comparisons, and pricing benchmarks.",
            href: user ? "/app" : "/login",
          },
        ],
      },
      { label: "Architecture", href: "#solution" },
      {
        label: "Platform",
        items: [
          {
            label: "Laya AI Decision Engine",
            description: "Type-safe confidence scoring, contradiction detection, and impact rating.",
            href: user ? "/app" : "/login",
          },
          {
            label: "Firestore Archive",
            description: "Every run saved with 1-click query rerun and full dossier loader.",
            href: user ? "/app" : "/login",
          },
          {
            label: "Context.dev Web Engine",
            description: "Live search, deep markdown scraping, domain mapping & brand intelligence.",
            href: user ? "/app" : "/login",
          },
        ],
      },
    ],
    [user]
  );

  const hero: TslHero = useMemo(
    () => ({
      badge: { mark: "AI", label: "Autonomous Intelligence Layer v2.1" },
      title: "Real-Time Market Intelligence\nPowered by Live AI Agents",
      text: "Ask any strategic question. Autonomous agents plan multi-step research, verify live web evidence, evaluate impact with Laya AI, and deliver sourced executive dossiers.",
      primary: {
        label: user ? "Open Workspace Console" : "Start Researching Free",
        href: user ? "/app" : "/signup",
      },
      secondary: {
        label: user ? "View History Archive" : "Sign In",
        href: user ? "/app" : "/login",
      },
      prompt: {
        label: "Autonomous Research Deck",
        placeholder: "Ask anything about a company, product, or market...",
        suggestions: [
          "What changed in Anthropic's API pricing and models recently?",
          "Which payment gateway should I use for my SaaS?",
          "Compare Supabase vs Neon vs Firebase on pricing & limits",
          "What are Stripe's current transaction fees and latest features?",
        ],
        models: ["Deep Research", "Fast Web Search", "Company Focus", "Market Analysis"],
      },
    }),
    [user]
  );

  const logos: TslLogo[] = useMemo(
    () => [
      { name: "LangGraph", mark: "langgraph", style: "bold" },
      { name: "Laya AI", mark: "laya", style: "bold" },
      { name: "Google Gemini", mark: "gemini", style: "bold" },
      { name: "Context.dev", mark: "context", style: "bold" },
      { name: "Langfuse", mark: "langfuse", style: "bold" },
      { name: "Firebase Firestore", mark: "firestore", style: "bold" },
      { name: "FastAPI", mark: "fastapi", style: "bold" },
    ],
    []
  );

  const problem: TslProblem = {
    kicker: "The Problem",
    title: "Market Analysis is Slow, Fragmented, *and Riddled with Unverified AI Hallucinations.*",
    items: [
      {
        icon: "layers",
        title: "Scattered Web Sources",
        text: "Teams spend hours manually searching competitor docs, pricing pages, and release blogs across dozens of browser tabs.",
      },
      {
        icon: "steps",
        title: "Unverified Hallucinations",
        text: "Standard LLMs generate outdated, unsourced guesses without checking live ground-truth URLs or flagging market contradictions.",
      },
      {
        icon: "eye",
        title: "No Decision Accountability",
        text: "Without calibrated confidence scoring, impact ratings, and recommended actions, raw text output cannot be trusted for executive strategy.",
      },
    ],
  };

  const solution: TslSolution = {
    kicker: "Architecture & Pipeline",
    title: "Four Autonomous Pillars from Query to Verified Dossier.",
    features: [
      {
        kicker: "01 // Planning",
        title: "Autonomous Multi-Task Planner",
        text: "Gemini 1.5 analyzes your query and orchestrates parallel search queries tailored for Deep, Search, Company, or Market modes.",
        points: ["Mode-adaptive plan generation", "Parallel entity decomposition", "Zero configuration needed"],
        visual: "builder",
      },
      {
        kicker: "02 // Retrieval",
        title: "Context.dev Live Web Engine",
        text: "Executes live web search and targeted scraping across official documentation, developer updates, and market reports.",
        points: ["Atomic claim extraction", "Source favicon attribution", "Direct URL citations"],
        visual: "tools",
      },
      {
        kicker: "03 // Decision Engine",
        title: "Laya AI Typed Decision Scoring",
        text: "Validates facts against reality, scores strategic impact, detects contradictions, and recommends concrete next actions.",
        points: ["Real vs unverified determination", "Confidence & impact grading", "Actionable executive takeaways"],
        visual: "trace",
      },
      {
        kicker: "04 // Persistence",
        title: "Firestore Intelligence Archive",
        text: "Every run is archived in client-side Firestore for instant retrieval, full report rehydration, and token cost accounting.",
        points: ["1-click query rerun", "Full markdown report export", "Transparent token cost accounting"],
        visual: "deploy",
      },
    ],
  };

  const stats: TslStat[] = [
    { value: 99.4, suffix: "%", decimals: 1, label: "Evidence ground truth accuracy" },
    { value: 4, label: "Specialized interactive modes" },
    { value: 2.8, prefix: "<", suffix: "s", decimals: 1, label: "Fast search round trip" },
    { value: 100, suffix: "%", label: "Direct source citation rate" },
  ];

  const cta: TslCta = {
    title: "Start researching markets in seconds",
    text: "Launch your first autonomous intelligence run with real-time web scraping and verified decision scoring.",
    action: user ? "Open Workspace" : "Create free account",
    placeholder: "Enter your work email",
  };

  const footer: TslFooter = {
    tagline: "Autonomous market intelligence powered by Google Gemini, Context.dev & Laya AI.",
    note: "© 2026 AI Market Intelligence. Built with 21st.dev living pixel mosaic.",
    columns: [
      {
        title: "Product",
        links: [
          { label: "Deep Research", href: user ? "/app" : "/login" },
          { label: "Fast Web Search", href: user ? "/app" : "/login" },
          { label: "Company Focus", href: user ? "/app" : "/login" },
          { label: "Market Analysis", href: user ? "/app" : "/login" },
        ],
      },
      {
        title: "Navigation",
        links: [
          { label: "Sign In", href: "/login" },
          { label: "Sign Up", href: "/signup" },
          { label: "Workspace Console", href: "/app" },
        ],
      },
    ],
  };

  function handleRun(prompt: string) {
    if (user) {
      router.push(`/app?q=${encodeURIComponent(prompt)}`);
    } else {
      router.push(`/login?q=${encodeURIComponent(prompt)}`);
    }
  }

  function handleSignUp(email: string) {
    router.push(`/signup?email=${encodeURIComponent(email)}`);
  }

  return (
    <div className="min-h-screen bg-canvas">
      <TesselAgentLanding
        brand="AI Market Intelligence"
        logo={<BrandLogo size={22} withWordmark={false} />}
        announcement={{
          label: "Introducing Autonomous Market Agents v2.1 with Laya AI Decision Scoring",
          href: user ? "/app" : "/login",
        }}
        nav={nav}
        signIn={{
          label: user ? "Open Workspace" : "Sign in",
          href: user ? "/app" : "/login",
        }}
        getStarted={{
          label: user ? "Workspace →" : "Start for free",
          href: user ? "/app" : "/signup",
        }}
        hero={hero}
        logos={logos}
        problem={problem}
        solution={solution}
        stats={stats}
        caseStudy={null}
        testimonials={null}
        pricing={null}
        cta={cta}
        footer={footer}
        palette="cobalt"
        theme="dark"
        themeToggle={true}
        onRun={handleRun}
        onSignUp={handleSignUp}
      />
    </div>
  );
}
