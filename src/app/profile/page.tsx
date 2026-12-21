"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useEffect, useState } from "react";
import Link from "next/link";
import ProfileHeader from "@/components/ProfileHeader";
import NoFitnessPlan from "@/components/NoFitnessPlan";
import CornerElements from "@/components/CornerElements";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ActivityIcon,
  AppleIcon,
  CalendarIcon,
  DumbbellIcon,
  SparklesIcon,
  TrophyIcon,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  getLocalPlans,
  getWorkoutScores,
  getYogaBestScores,
  getYogaHistory,
  type WorkoutScoreEntry,
  type YogaSessionEntry,
} from "@/lib/storage";
import type { LocalPlanRecord } from "@/lib/plan-generator";
import { YOGA_POSES } from "@/lib/yoga-data";

const ProfilePage = () => {
  const { user } = useUser();
  const userId = user?.id;

  const convexPlans = useQuery(api.plans.getUserPlans, userId ? { userId } : "skip");
  const [localPlans, setLocalPlans] = useState<LocalPlanRecord[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<null | string>(null);
  const [workoutScores, setWorkoutScores] = useState<WorkoutScoreEntry[]>([]);
  const [yogaBest, setYogaBest] = useState<Record<string, number>>({});
  const [yogaHistory, setYogaHistory] = useState<YogaSessionEntry[]>([]);

  useEffect(() => {
    setWorkoutScores(getWorkoutScores());
    setYogaBest(getYogaBestScores());
    setYogaHistory(getYogaHistory());
    setLocalPlans(getLocalPlans(userId));
  }, [userId]);

  const allPlans = [...(convexPlans ?? []), ...localPlans];

  const activePlan = allPlans?.find((plan) => plan.isActive);
  const currentPlan = selectedPlanId
    ? allPlans?.find((plan) => plan._id === selectedPlanId)
    : activePlan;

  const totalReps = workoutScores.reduce((sum, s) => sum + s.repetition, 0);
  const yogaPosesTried = Object.keys(yogaBest).length;

  return (
    <section className="relative z-10 pt-10 pb-28 flex-grow container mx-auto px-4 space-y-8">
      <ProfileHeader user={user} />

      {/* QUICK UNIFIED ACTIVITY SUMMARY */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="relative backdrop-blur-sm border border-border rounded-lg p-5 bg-card/80">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-muted-foreground">WORKOUT AI REPS</span>
            <ActivityIcon className="w-4 h-4 text-primary" />
          </div>
          <div className="text-3xl font-bold font-mono text-primary">{totalReps}</div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{workoutScores.length} sessions logged</span>
            <Link href="/workout" className="text-primary hover:underline font-mono">
              Train →
            </Link>
          </div>
        </div>

        <div className="relative backdrop-blur-sm border border-border rounded-lg p-5 bg-card/80">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-muted-foreground">YOGA POSES MASTERED</span>
            <SparklesIcon className="w-4 h-4 text-primary" />
          </div>
          <div className="text-3xl font-bold font-mono text-primary">
            {yogaPosesTried}/{YOGA_POSES.length}
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{yogaHistory.length} holds recorded</span>
            <Link href="/yoga" className="text-primary hover:underline font-mono">
              Practice →
            </Link>
          </div>
        </div>

        <div className="relative backdrop-blur-sm border border-border rounded-lg p-5 bg-card/80">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-muted-foreground">SAVED AI PLANS</span>
            <DumbbellIcon className="w-4 h-4 text-primary" />
          </div>
          <div className="text-3xl font-bold font-mono text-primary">
            {allPlans?.length ?? 0}
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>Voice-generated programs</span>
            <Link href="/generate-program" className="text-primary hover:underline font-mono">
              Generate →
            </Link>
          </div>
        </div>
      </div>

      {/* SAVED PLANS */}
      {allPlans && allPlans.length > 0 ? (
        <div className="space-y-8">
          <div className="relative backdrop-blur-sm border border-border p-6 rounded-lg">
            <CornerElements />
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold tracking-tight">
                <span className="text-primary">Your</span>{" "}
                <span className="text-foreground">Fitness Plans</span>
              </h2>
              <div className="font-mono text-xs text-muted-foreground">
                TOTAL: {allPlans.length}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {allPlans.map((plan) => (
                <Button
                  key={plan._id}
                  onClick={() => setSelectedPlanId(plan._id)}
                  className={`text-foreground border hover:text-white ${
                    (selectedPlanId ?? activePlan?._id) === plan._id
                      ? "bg-primary/20 text-primary border-primary"
                      : "bg-transparent border-border hover:border-primary/50"
                  }`}
                >
                  {plan.name}
                  {plan.isActive && (
                    <span className="ml-2 bg-green-500/20 text-green-500 text-xs px-2 py-0.5 rounded">
                      ACTIVE
                    </span>
                  )}
                </Button>
              ))}
            </div>
          </div>

          {currentPlan && (
            <div className="relative backdrop-blur-sm border border-border rounded-lg p-6">
              <CornerElements />

              <div className="flex items-center gap-2 mb-4">
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                <h3 className="text-lg font-bold">
                  PLAN: <span className="text-primary">{currentPlan.name}</span>
                </h3>
              </div>

              <Tabs defaultValue="workout" className="w-full">
                <TabsList className="mb-6 w-full grid grid-cols-3 bg-black/50 border">
                  <TabsTrigger
                    value="workout"
                    className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary"
                  >
                    <DumbbellIcon className="mr-2 size-4" />
                    Workout Plan
                  </TabsTrigger>
                  <TabsTrigger
                    value="diet"
                    className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary"
                  >
                    <AppleIcon className="mr-2 h-4 w-4" />
                    Diet Plan
                  </TabsTrigger>
                  <TabsTrigger
                    value="history"
                    className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary"
                  >
                    <TrophyIcon className="mr-2 h-4 w-4" />
                    AI Activity
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="workout">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-4">
                      <CalendarIcon className="h-4 w-4 text-primary" />
                      <span className="font-mono text-sm text-muted-foreground">
                        SCHEDULE: {currentPlan.workoutPlan.schedule.join(", ")}
                      </span>
                    </div>

                    <Accordion type="multiple" className="space-y-4">
                      {currentPlan.workoutPlan.exercises.map((exerciseDay, index) => (
                        <AccordionItem
                          key={index}
                          value={exerciseDay.day}
                          className="border rounded-lg overflow-hidden"
                        >
                          <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-primary/10 font-mono">
                            <div className="flex justify-between w-full items-center pr-2">
                              <span className="text-primary">{exerciseDay.day}</span>
                              <div className="text-xs text-muted-foreground">
                                {exerciseDay.routines.length} EXERCISES
                              </div>
                            </div>
                          </AccordionTrigger>

                          <AccordionContent className="pb-4 px-4">
                            <div className="space-y-3 mt-2">
                              {exerciseDay.routines.map((routine, routineIndex) => {
                                const lower = routine.name.toLowerCase();
                                const trackHref = lower.includes("push")
                                  ? "/workout?exercise=push-up"
                                  : lower.includes("squat")
                                    ? "/workout?exercise=squat"
                                    : lower.includes("yoga")
                                      ? "/yoga"
                                      : null;
                                return (
                                  <div
                                    key={routineIndex}
                                    className="border border-border rounded p-3 bg-background/50"
                                  >
                                    <div className="flex flex-wrap justify-between items-start gap-2 mb-2">
                                      <h4 className="font-semibold text-foreground">
                                        {routine.name}
                                      </h4>
                                      <div className="flex items-center gap-2">
                                        <div className="px-2 py-1 rounded bg-primary/20 text-primary text-xs font-mono">
                                          {routine.sets} SETS
                                        </div>
                                        <div className="px-2 py-1 rounded bg-secondary/20 text-secondary text-xs font-mono">
                                          {routine.reps} REPS
                                        </div>
                                        {trackHref && (
                                          <Link
                                            href={trackHref}
                                            className="px-2 py-1 rounded border border-primary/50 text-primary text-xs font-mono hover:bg-primary/10"
                                          >
                                            Track Live
                                          </Link>
                                        )}
                                      </div>
                                    </div>
                                    {routine.description && (
                                      <p className="text-sm text-muted-foreground mt-1">
                                        {routine.description}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </div>
                </TabsContent>

                <TabsContent value="diet">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center mb-4">
                      <span className="font-mono text-sm text-muted-foreground">
                        DAILY CALORIE TARGET
                      </span>
                      <div className="font-mono text-xl text-primary">
                        {currentPlan.dietPlan.dailyCalories} KCAL
                      </div>
                    </div>

                    <div className="h-px w-full bg-border my-4" />

                    <div className="space-y-4">
                      {currentPlan.dietPlan.meals.map((meal, index) => (
                        <div
                          key={index}
                          className="border border-border rounded-lg overflow-hidden p-4"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-2 h-2 rounded-full bg-primary" />
                            <h4 className="font-mono text-primary">{meal.name}</h4>
                          </div>
                          <ul className="space-y-2">
                            {meal.foods.map((food, foodIndex) => (
                              <li
                                key={foodIndex}
                                className="flex items-center gap-2 text-sm text-muted-foreground"
                              >
                                <span className="text-xs text-primary font-mono">
                                  {String(foodIndex + 1).padStart(2, "0")}
                                </span>
                                {food}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="history">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="border border-border rounded-lg p-4 bg-background/50">
                      <h4 className="font-mono text-sm text-primary mb-3">
                        RECENT WORKOUT AI SESSIONS
                      </h4>
                      {workoutScores.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          No workout tracker sessions yet.{" "}
                          <Link href="/workout" className="text-primary underline">
                            Start one now
                          </Link>
                          .
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                          {workoutScores.slice(0, 10).map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between border border-border rounded p-2.5 text-sm"
                            >
                              <div>
                                <div className="font-medium">{entry.nameWorkout}</div>
                                <div className="text-xs text-muted-foreground">
                                  {entry.duration} • {entry.date}
                                </div>
                              </div>
                              <div className="font-mono text-primary font-bold">
                                {entry.repetition} reps
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="border border-border rounded-lg p-4 bg-background/50">
                      <h4 className="font-mono text-sm text-primary mb-3">
                        YOGA BEST HOLD TIMES
                      </h4>
                      <div className="space-y-2">
                        {YOGA_POSES.map((pose) => (
                          <div
                            key={pose.id}
                            className="flex items-center justify-between border border-border rounded p-2.5 text-sm"
                          >
                            <span>{pose.name}</span>
                            <span className="font-mono text-primary">
                              {(yogaBest[pose.id] ?? 0).toFixed(2)}s
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      ) : (
        <NoFitnessPlan />
      )}
    </section>
  );
};

export default ProfilePage;
