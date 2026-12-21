import CornerElements from "@/components/CornerElements";
import TerminalOverlay from "@/components/TerminalOverlay";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import UserPrograms from "@/components/UserPrograms";
import {
  ActivityIcon,
  ArrowRightIcon,
  DumbbellIcon,
  MicIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";

const MODULES = [
  {
    id: "01",
    title: "AI Workout Tracker",
    subtitle: "Push-Ups & Squats",
    href: "/workout",
    cta: "Launch Tracker",
    icon: ActivityIcon,
    badge: "MoveNet + TFJS",
    description:
      "Real-time webcam & video rep counter with joint angle arcs, audio coaching cues, form advice, countdown timer, and local score history.",
    features: [
      "Live Push-Up & Squat classifier models",
      "Angle overlays & rep stage guidance",
      "Webcam or uploaded video analysis",
    ],
  },
  {
    id: "02",
    title: "AI Yoga Trainer",
    subtitle: "7 Guided Poses",
    href: "/yoga",
    cta: "Start Yoga",
    icon: SparklesIcon,
    badge: "MoveNet Thunder",
    description:
      "Practice Tree, Chair, Cobra, Warrior III, Downward Dog, Triangle, and Shoulderstand with live skeleton alignment feedback and hold timers.",
    features: [
      "Real-time pose confidence detection",
      "Step-by-step tutorials & pose cards",
      "Best hold timer & session tracking",
    ],
  },
  {
    id: "03",
    title: "AI Program Coach",
    subtitle: "Voice Plans & Diet",
    href: "/generate-program",
    cta: "Build Program",
    icon: MicIcon,
    badge: "Vapi + Gemini + Convex",
    description:
      "Talk directly with our AI fitness voice assistant to generate personalized weekly workout routines and daily nutrition plans saved to your profile.",
    features: [
      "Voice-driven fitness assessment",
      "Custom workout & calorie meal plans",
      "Saved in your personal profile",
    ],
  },
];

const HomePage = () => {
  return (
    <div className="flex flex-col min-h-screen text-foreground overflow-hidden">
      {/* HERO SECTION */}
      <section className="relative z-10 py-16 md:py-24 flex-grow">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative">
            {/* CORNER DECORATION */}
            <div className="hidden lg:block absolute -top-8 left-0 w-36 h-36 border-l-2 border-t-2 border-border pointer-events-none" />

            {/* LEFT SIDE CONTENT */}
            <div className="lg:col-span-7 space-y-7 relative">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/10 font-mono text-xs text-primary">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                PROJECT FLEXIT — 3 AI MODULES UNIFIED
              </div>

              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-tight">
                <div>
                  <span className="text-foreground">Transform</span>
                </div>
                <div>
                  <span className="text-primary">Your Body</span>
                </div>
                <div className="pt-1">
                  <span className="text-foreground">With Unified</span>
                </div>
                <div className="pt-1">
                  <span className="text-foreground">AI</span>
                  <span className="text-primary"> Fitness</span>
                </div>
              </h1>

              <div className="h-px w-full bg-gradient-to-r from-primary via-secondary to-primary opacity-50" />

              <p className="text-lg md:text-xl text-muted-foreground max-w-xl">
                One platform for voice-generated workout & diet plans, real-time Push-Up &
                Squat rep counting, and live AI Yoga pose coaching.
              </p>

              {/* STATS */}
              <div className="flex flex-wrap items-center gap-8 py-3 font-mono">
                <div className="flex flex-col">
                  <div className="text-2xl text-primary">3-IN-1</div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    AI MODULES
                  </div>
                </div>
                <div className="h-10 w-px bg-gradient-to-b from-transparent via-border to-transparent" />
                <div className="flex flex-col">
                  <div className="text-2xl text-primary">7</div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    YOGA POSES
                  </div>
                </div>
                <div className="h-10 w-px bg-gradient-to-b from-transparent via-border to-transparent" />
                <div className="flex flex-col">
                  <div className="text-2xl text-primary">LIVE</div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    REP TRACKING
                  </div>
                </div>
              </div>

              {/* PRIMARY CTAS */}
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  size="lg"
                  asChild
                  className="bg-primary text-primary-foreground px-7 py-6 text-base font-mono hover:bg-primary/90"
                >
                  <Link href="/workout" className="flex items-center">
                    <DumbbellIcon className="mr-2 size-5" />
                    Workout Tracker
                    <ArrowRightIcon className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="border-primary/50 text-primary hover:bg-primary/10 hover:text-white px-7 py-6 text-base font-mono"
                >
                  <Link href="/yoga" className="flex items-center">
                    <SparklesIcon className="mr-2 size-5" />
                    Yoga Trainer
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="border-border text-foreground hover:border-primary/50 hover:text-primary px-7 py-6 text-base font-mono"
                >
                  <Link href="/generate-program" className="flex items-center">
                    <MicIcon className="mr-2 size-5" />
                    AI Plan Coach
                  </Link>
                </Button>
              </div>
            </div>

            {/* RIGHT SIDE VISUAL */}
            <div className="lg:col-span-5 relative">
              <div className="absolute -inset-4 pointer-events-none">
                <div className="absolute top-0 left-0 w-16 h-16 border-l-2 border-t-2 border-border" />
                <div className="absolute top-0 right-0 w-16 h-16 border-r-2 border-t-2 border-border" />
                <div className="absolute bottom-0 left-0 w-16 h-16 border-l-2 border-b-2 border-border" />
                <div className="absolute bottom-0 right-0 w-16 h-16 border-r-2 border-b-2 border-border" />
              </div>

              <div className="relative aspect-square max-w-lg mx-auto">
                <div className="relative overflow-hidden rounded-lg bg-black border border-border">
                  <img
                    src="/hero-ai3.png"
                    alt="AI Fitness Coach"
                    className="size-full object-cover object-center"
                  />

                  <div className="absolute inset-0 bg-[linear-gradient(transparent_0%,transparent_calc(50%-1px),var(--cyber-glow-primary)_50%,transparent_calc(50%+1px),transparent_100%)] bg-[length:100%_8px] animate-scanline pointer-events-none" />

                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-1/3 left-1/3 w-1/3 h-1/3 border border-primary/40 rounded-full" />
                    <div className="absolute top-1/2 left-0 w-1/4 h-px bg-primary/50" />
                    <div className="absolute top-1/2 right-0 w-1/4 h-px bg-primary/50" />
                    <div className="absolute top-0 left-1/2 h-1/4 w-px bg-primary/50" />
                    <div className="absolute bottom-0 left-1/2 h-1/4 w-px bg-primary/50" />
                  </div>

                  <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
                </div>

                <TerminalOverlay />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* UNIFIED MODULES SECTION */}
      <section className="relative z-10 py-14">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="text-center mb-12">
            <p className="font-mono text-xs text-primary tracking-widest uppercase mb-2">
              INTEGRATED SUITE
            </p>
            <h2 className="text-3xl md:text-4xl font-bold">
              Choose Your <span className="text-primary">Training Mode</span>
            </h2>
            <p className="text-muted-foreground mt-3 max-w-xl mx-auto">
              All three AI engines—rep tracking, yoga pose alignment, and voice coaching—combined
              into one seamless workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {MODULES.map(({ id, title, subtitle, href, cta, icon: Icon, badge, description, features }) => (
              <Card
                key={id}
                className="relative bg-card/90 backdrop-blur-sm border border-border hover:border-primary/60 transition-all flex flex-col"
              >
                <CornerElements />
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs text-primary">MODULE.{id}</span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-primary/10 border border-primary/20 text-primary">
                      {badge}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-primary">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <CardTitle className="text-xl">{title}</CardTitle>
                      <p className="text-xs font-mono text-muted-foreground">{subtitle}</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 flex-grow">
                  <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
                  <ul className="space-y-1.5 text-xs text-foreground/90 font-mono">
                    {features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter className="pt-4 border-t border-border">
                  <Button
                    asChild
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-mono"
                  >
                    <Link href={href} className="flex items-center justify-center">
                      {cta}
                      <ArrowRightIcon className="ml-2 w-4 h-4" />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <UserPrograms />
    </div>
  );
};

export default HomePage;
