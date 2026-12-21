"use client";

import CornerElements from "@/components/CornerElements";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { generatePersonalizedPlan, type PlanFormInput } from "@/lib/plan-generator";
import { saveLocalPlan } from "@/lib/storage";
import { vapi } from "@/lib/vapi";
import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { AlertTriangleIcon, ClipboardListIcon, MicIcon, SparklesIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";

const GenerateProgramPage = () => {
  const [callActive, setCallActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [messages, setMessages] = useState<Array<{ content: string; role: string }>>([]);
  const [callEnded, setCallEnded] = useState(false);
  const [vapiError, setVapiError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState("form");
  const [savingPlan, setSavingPlan] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState<PlanFormInput>({
    age: 25,
    heightCm: 175,
    weightKg: 70,
    fitnessGoal: "Muscle Gain",
    fitnessLevel: "Beginner",
    workoutDays: 4,
    injuries: "None",
    dietaryRestrictions: "None",
  });

  const { user } = useUser();
  const router = useRouter();
  const createPlan = useMutation(api.plans.createPlan);
  const messageContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const originalError = console.error;
    console.error = function (msg, ...args) {
      if (
        msg &&
        ((typeof msg === "string" && msg.includes("Meeting has ended")) ||
          (args[0] && args[0].toString().includes("Meeting has ended")))
      ) {
        return;
      }
      return originalError.call(console, msg, ...args);
    };
    return () => {
      console.error = originalError;
    };
  }, []);

  useEffect(() => {
    if (messageContainerRef.current) {
      messageContainerRef.current.scrollTop = messageContainerRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (callEnded) {
      const redirectTimer = setTimeout(() => {
        router.push("/profile");
      }, 1500);
      return () => clearTimeout(redirectTimer);
    }
  }, [callEnded, router]);

  useEffect(() => {
    const handleCallStart = () => {
      setVapiError(null);
      setConnecting(false);
      setCallActive(true);
      setCallEnded(false);
    };

    const handleCallEnd = () => {
      setCallActive(false);
      setConnecting(false);
      setIsSpeaking(false);
      setCallEnded(true);
    };

    const handleSpeechStart = () => setIsSpeaking(true);
    const handleSpeechEnd = () => setIsSpeaking(false);

    const handleMessage = (message: {
      type?: string;
      transcriptType?: string;
      transcript?: string;
      role?: string;
    }) => {
      if (
        message.type === "transcript" &&
        message.transcriptType === "final" &&
        message.transcript
      ) {
        setMessages((prev) => [
          ...prev,
          { content: message.transcript!, role: message.role ?? "assistant" },
        ]);
      }
    };

    const handleError = (error: unknown) => {
      console.log("Vapi Error", error);
      setConnecting(false);
      setCallActive(false);
      const msg = extractErrorMessage(error);
      setVapiError(msg);
    };

    vapi
      .on("call-start", handleCallStart)
      .on("call-end", handleCallEnd)
      .on("speech-start", handleSpeechStart)
      .on("speech-end", handleSpeechEnd)
      .on("message", handleMessage)
      .on("error", handleError);

    return () => {
      vapi
        .off("call-start", handleCallStart)
        .off("call-end", handleCallEnd)
        .off("speech-start", handleSpeechStart)
        .off("speech-end", handleSpeechEnd)
        .off("message", handleMessage)
        .off("error", handleError);
    };
  }, []);

  const toggleCall = async () => {
    if (callActive) {
      vapi.stop();
      return;
    }

    setVapiError(null);
    const workflowId = process.env.NEXT_PUBLIC_VAPI_WORKFLOW_ID;
    if (!workflowId || !process.env.NEXT_PUBLIC_VAPI_API_KEY) {
      setVapiError("Vapi API key or Workflow ID is missing in .env.local.");
      return;
    }

    try {
      setConnecting(true);
      setMessages([]);
      setCallEnded(false);

      const fullName = user?.firstName
        ? `${user.firstName} ${user.lastName || ""}`.trim()
        : "There";

      await vapi.start(workflowId, {
        variableValues: {
          full_name: fullName,
          user_id: user?.id,
        },
      });
    } catch (error) {
      console.log("Failed to start call", error);
      setConnecting(false);
      setVapiError(extractErrorMessage(error));
    }
  };

  const handleGenerateFromForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavingPlan(true);

    try {
      const userId = user?.id ?? "guest";
      const plan = generatePersonalizedPlan(form);

      // Save to Convex when available, always fallback to localStorage so user never loses their plan
      let savedToConvex = false;
      if (user?.id) {
        try {
          await createPlan({
            userId: user.id,
            name: plan.name,
            workoutPlan: plan.workoutPlan,
            dietPlan: plan.dietPlan,
            isActive: true,
          });
          savedToConvex = true;
        } catch (convexErr) {
          console.warn("Convex save failed, saving locally instead:", convexErr);
        }
      }

      if (!savedToConvex) {
        saveLocalPlan({
          userId,
          name: plan.name,
          workoutPlan: plan.workoutPlan,
          dietPlan: plan.dietPlan,
        });
      }

      router.push("/profile");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not generate plan.");
    } finally {
      setSavingPlan(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen text-foreground overflow-hidden pb-16 pt-10">
      <div className="container mx-auto px-4 h-full max-w-5xl space-y-8">
        {/* TITLE */}
        <div className="text-center">
          <p className="font-mono text-xs text-primary tracking-wider mb-2">
            MODULE.03 // PERSONALIZED FITNESS &amp; DIET COACH
          </p>
          <h1 className="text-3xl md:text-4xl font-bold font-mono">
            <span>Generate Your </span>
            <span className="text-primary uppercase">Fitness Program</span>
          </h1>
          <p className="text-muted-foreground mt-2 max-w-xl mx-auto">
            Use the instant Plan Builder or talk with our Vapi voice assistant to create your
            personalized workout and nutrition plan.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 bg-card border border-border">
            <TabsTrigger
              value="form"
              className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary font-mono"
            >
              <ClipboardListIcon className="w-4 h-4 mr-2" />
              Instant Builder
            </TabsTrigger>
            <TabsTrigger
              value="voice"
              className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary font-mono"
            >
              <MicIcon className="w-4 h-4 mr-2" />
              Voice AI Call
            </TabsTrigger>
          </TabsList>

          {/* INSTANT PLAN BUILDER TAB */}
          <TabsContent value="form">
            <Card className="relative bg-card/90 border-border max-w-3xl mx-auto">
              <CornerElements />
              <CardHeader>
                <CardTitle className="font-mono text-primary flex items-center gap-2">
                  <SparklesIcon className="w-5 h-5" />
                  Build Your Personalized Plan
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGenerateFromForm} className="space-y-5">
                  {formError && (
                    <div className="p-3 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive text-sm font-mono">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">Age</span>
                      <input
                        type="number"
                        min={13}
                        max={90}
                        required
                        value={form.age}
                        onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">
                        Height (cm)
                      </span>
                      <input
                        type="number"
                        min={120}
                        max={230}
                        required
                        value={form.heightCm}
                        onChange={(e) => setForm({ ...form, heightCm: Number(e.target.value) })}
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">
                        Weight (kg)
                      </span>
                      <input
                        type="number"
                        min={30}
                        max={220}
                        required
                        value={form.weightKg}
                        onChange={(e) => setForm({ ...form, weightKg: Number(e.target.value) })}
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">
                        Fitness Goal
                      </span>
                      <select
                        value={form.fitnessGoal}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            fitnessGoal: e.target.value as PlanFormInput["fitnessGoal"],
                          })
                        }
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      >
                        <option value="Muscle Gain">Muscle Gain</option>
                        <option value="Weight Loss">Weight Loss</option>
                        <option value="Strength">Strength</option>
                        <option value="General Fitness">General Fitness</option>
                      </select>
                    </label>

                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">
                        Experience Level
                      </span>
                      <select
                        value={form.fitnessLevel}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            fitnessLevel: e.target.value as PlanFormInput["fitnessLevel"],
                          })
                        }
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </label>

                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">
                        Days / Week
                      </span>
                      <select
                        value={form.workoutDays}
                        onChange={(e) => setForm({ ...form, workoutDays: Number(e.target.value) })}
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      >
                        {[2, 3, 4, 5, 6].map((d) => (
                          <option key={d} value={d}>
                            {d} days / week
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">
                        Dietary Preference
                      </span>
                      <select
                        value={form.dietaryRestrictions}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            dietaryRestrictions: e.target
                              .value as PlanFormInput["dietaryRestrictions"],
                          })
                        }
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      >
                        <option value="None">None</option>
                        <option value="Vegetarian">Vegetarian</option>
                        <option value="Vegan">Vegan</option>
                        <option value="Lactose-Free">Lactose-Free</option>
                        <option value="Gluten-Free">Gluten-Free</option>
                        <option value="Keto">Keto</option>
                      </select>
                    </label>

                    <label className="space-y-1.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground uppercase">
                        Injuries / Limitations
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. None, knee pain, lower back"
                        value={form.injuries}
                        onChange={(e) => setForm({ ...form, injuries: e.target.value })}
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="pt-2">
                    <Button
                      type="submit"
                      size="lg"
                      disabled={savingPlan}
                      className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-mono text-base"
                    >
                      <SparklesIcon className="w-5 h-5 mr-2" />
                      {savingPlan ? "Generating Your Plan..." : "Generate My Workout & Diet Plan"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* VOICE AI CALL TAB (VAPI) */}
          <TabsContent value="voice" className="space-y-6">
            {vapiError && (
              <div className="p-4 rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-200 flex items-start gap-3">
                <AlertTriangleIcon className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-2 text-sm">
                  <div className="font-mono font-bold text-amber-300">
                    Voice Call Could Not Start
                  </div>
                  <p>{vapiError}</p>
                  <p className="text-xs text-amber-200/80">
                    If your Vapi wallet balance is \$0, add credits or replace{" "}
                    <code className="bg-black/40 px-1 rounded">NEXT_PUBLIC_VAPI_API_KEY</code> in{" "}
                    <code className="bg-black/40 px-1 rounded">.env.local</code> — or use the{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("form")}
                      className="underline text-primary font-semibold"
                    >
                      Instant Builder
                    </button>{" "}
                    right now for free.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* AI ASSISTANT CARD */}
              <Card className="bg-card/90 backdrop-blur-sm border border-border overflow-hidden relative">
                <div className="aspect-video flex flex-col items-center justify-center p-6 relative">
                  <div
                    className={`absolute inset-0 ${
                      isSpeaking ? "opacity-30" : "opacity-0"
                    } transition-opacity duration-300`}
                  >
                    <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 flex justify-center items-center h-20">
                      {[...Array(5)].map((_, i) => (
                        <div
                          key={i}
                          className={`mx-1 h-16 w-1 bg-primary rounded-full ${
                            isSpeaking ? "animate-sound-wave" : ""
                          }`}
                          style={{ animationDelay: `${i * 0.1}s` }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="relative size-32 mb-4">
                    <div
                      className={`absolute inset-0 bg-primary opacity-10 rounded-full blur-lg ${
                        isSpeaking ? "animate-pulse" : ""
                      }`}
                    />
                    <div className="relative w-full h-full rounded-full bg-card flex items-center justify-center border border-border overflow-hidden">
                      <img
                        src="/ai-avatar.png"
                        alt="AI Assistant"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  <h2 className="text-xl font-bold text-foreground">Flexit AI</h2>
                  <p className="text-sm text-muted-foreground mt-1">Fitness &amp; Diet Coach</p>

                  <div
                    className={`mt-4 flex items-center gap-2 px-3 py-1 rounded-full bg-card border border-border ${
                      isSpeaking ? "border-primary" : ""
                    }`}
                  >
                    <div
                      className={`w-2 h-2 rounded-full ${
                        isSpeaking ? "bg-primary animate-pulse" : "bg-muted"
                      }`}
                    />
                    <span className="text-xs text-muted-foreground">
                      {isSpeaking
                        ? "Speaking..."
                        : callActive
                          ? "Listening..."
                          : callEnded
                            ? "Redirecting to profile..."
                            : "Waiting..."}
                    </span>
                  </div>
                </div>
              </Card>

              {/* USER CARD */}
              <Card className="bg-card/90 backdrop-blur-sm border overflow-hidden relative">
                <div className="aspect-video flex flex-col items-center justify-center p-6 relative">
                  <div className="relative size-32 mb-4">
                    <img
                      src={user?.imageUrl}
                      alt="User"
                      className="size-full object-cover rounded-full"
                    />
                  </div>
                  <h2 className="text-xl font-bold text-foreground">You</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "Guest"}
                  </p>
                  <div className="mt-4 flex items-center gap-2 px-3 py-1 rounded-full bg-card border">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-xs text-muted-foreground">Ready</span>
                  </div>
                </div>
              </Card>
            </div>

            {messages.length > 0 && (
              <div
                ref={messageContainerRef}
                className="w-full bg-card/90 backdrop-blur-sm border border-border rounded-xl p-4 h-64 overflow-y-auto scroll-smooth"
              >
                <div className="space-y-3">
                  {messages.map((msg, index) => (
                    <div key={index} className="animate-fadeIn">
                      <div className="font-semibold text-xs text-muted-foreground mb-1">
                        {msg.role === "assistant" ? "Flexit AI" : "You"}:
                      </div>
                      <p className="text-foreground">{msg.content}</p>
                    </div>
                  ))}
                  {callEnded && (
                    <div className="animate-fadeIn">
                      <div className="font-semibold text-xs text-primary mb-1">System:</div>
                      <p className="text-foreground">
                        Your fitness program has been created! Redirecting to your profile...
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="w-full flex justify-center gap-4">
              <Button
                className={`w-44 text-lg rounded-3xl font-mono ${
                  callActive
                    ? "bg-destructive hover:bg-destructive/90"
                    : callEnded
                      ? "bg-green-600 hover:bg-green-700"
                      : "bg-primary hover:bg-primary/90 text-primary-foreground"
                } relative`}
                onClick={toggleCall}
                disabled={connecting || callEnded}
              >
                {connecting && (
                  <span className="absolute inset-0 rounded-full animate-ping bg-primary/50 opacity-75" />
                )}
                <span>
                  {callActive
                    ? "End Call"
                    : connecting
                      ? "Connecting..."
                      : callEnded
                        ? "View Profile"
                        : "Start Call"}
                </span>
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

function extractErrorMessage(error: unknown): string {
  if (!error) return "Unable to connect to Vapi voice service.";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object") {
    const obj = error as Record<string, unknown>;
    if (typeof obj.message === "string") return obj.message;
    if (obj.error && typeof obj.error === "object") {
      const inner = obj.error as Record<string, unknown>;
      if (typeof inner.message === "string") return inner.message;
      if (typeof inner.msg === "string") return inner.msg;
    }
    if (typeof obj.error === "string") return obj.error;
    try {
      return JSON.stringify(error);
    } catch {
      return "Vapi rejected the call request.";
    }
  }
  return String(error);
}

export default GenerateProgramPage;
