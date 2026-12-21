import CornerElements from "@/components/CornerElements";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { USER_PROGRAMS } from "@/constants";
import {
  ActivityIcon,
  AppleIcon,
  ArrowLeftIcon,
  CalendarIcon,
  DumbbellIcon,
  ShieldIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function ProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const program = USER_PROGRAMS.find((p) => String(p.id) === id);

  if (!program) {
    notFound();
  }

  return (
    <div className="container mx-auto max-w-5xl px-4 py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button asChild variant="outline" className="border-border hover:border-primary/50">
          <Link href="/" className="flex items-center gap-2 font-mono text-xs">
            <ArrowLeftIcon className="w-4 h-4" />
            Back to Home
          </Link>
        </Button>

        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline" className="border-primary/40 text-primary">
            <Link href="/workout">
              <ActivityIcon className="w-4 h-4 mr-1.5" />
              Try Workout AI
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="border-primary/40 text-primary">
            <Link href="/yoga">
              <SparklesIcon className="w-4 h-4 mr-1.5" />
              Try Yoga AI
            </Link>
          </Button>
        </div>
      </div>

      {/* HEADER */}
      <div className="relative backdrop-blur-sm bg-card/90 border border-border rounded-lg p-6 md:p-8">
        <CornerElements />
        <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
          <div className="flex items-center gap-4">
            <img
              src={program.profilePic}
              alt={program.first_name}
              className="w-20 h-20 rounded-full object-cover border border-primary/40"
            />
            <div>
              <p className="font-mono text-xs text-primary mb-1">
                USER.{program.id} • {program.fitness_level.toUpperCase()}
              </p>
              <h1 className="text-3xl font-bold">
                {program.first_name}
                <span className="text-primary">.exe</span>
              </h1>
              <p className="text-sm text-muted-foreground font-mono mt-1">
                {program.fitness_goal} • {program.workout_days} days/week • {program.equipment_access}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="border border-border rounded px-3 py-2 bg-background/60">
              <div className="text-muted-foreground">AGE</div>
              <div className="text-primary text-sm">{program.age}y</div>
            </div>
            <div className="border border-border rounded px-3 py-2 bg-background/60">
              <div className="text-muted-foreground">HEIGHT</div>
              <div className="text-primary text-sm">{program.height}</div>
            </div>
            <div className="border border-border rounded px-3 py-2 bg-background/60">
              <div className="text-muted-foreground">WEIGHT</div>
              <div className="text-primary text-sm">{program.weight}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* WORKOUT PLAN */}
        <Card className="bg-card/90 border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DumbbellIcon className="w-5 h-5 text-primary" />
              {program.workout_plan.title}
            </CardTitle>
            <p className="text-sm text-muted-foreground">{program.workout_plan.description}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {program.workout_plan.weekly_schedule.map((slot) => (
              <div
                key={slot.day}
                className="flex items-center justify-between border border-border rounded-lg p-3 bg-background/50"
              >
                <div className="flex items-center gap-2.5">
                  <CalendarIcon className="w-4 h-4 text-primary" />
                  <div>
                    <div className="font-mono text-sm text-primary">{slot.day}</div>
                    <div className="text-xs text-muted-foreground">{slot.focus}</div>
                  </div>
                </div>
                <span className="font-mono text-xs px-2 py-1 rounded bg-primary/10 text-primary">
                  {slot.duration}
                </span>
              </div>
            ))}
            <div className="pt-2 flex items-center gap-2 text-xs text-muted-foreground border-t border-border">
              <ShieldIcon className="w-4 h-4 text-primary shrink-0" />
              <span>Considerations: {program.injuries}</span>
            </div>
          </CardContent>
        </Card>

        {/* DIET PLAN */}
        <Card className="bg-card/90 border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AppleIcon className="w-5 h-5 text-primary" />
              {program.diet_plan.title}
            </CardTitle>
            <p className="text-sm text-muted-foreground">{program.diet_plan.description}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs">
              <div className="border border-primary/30 bg-primary/10 rounded p-2">
                <div className="text-muted-foreground">TARGET</div>
                <div className="text-primary font-bold">{program.diet_plan.daily_calories}</div>
              </div>
              <div className="border border-border bg-background/60 rounded p-2">
                <div className="text-muted-foreground">PROT</div>
                <div className="text-foreground font-bold">{program.diet_plan.macros.protein}</div>
              </div>
              <div className="border border-border bg-background/60 rounded p-2">
                <div className="text-muted-foreground">CARB</div>
                <div className="text-foreground font-bold">{program.diet_plan.macros.carbs}</div>
              </div>
              <div className="border border-border bg-background/60 rounded p-2">
                <div className="text-muted-foreground">FAT</div>
                <div className="text-foreground font-bold">{program.diet_plan.macros.fats}</div>
              </div>
            </div>

            <div className="space-y-2.5">
              {program.diet_plan.meal_examples.map((item) => (
                <div
                  key={item.meal}
                  className="border border-border rounded-lg p-3 bg-background/50"
                >
                  <div className="font-mono text-xs text-primary mb-1">{item.meal}</div>
                  <div className="text-sm text-muted-foreground">{item.example}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="text-center pt-4">
        <Button
          asChild
          size="lg"
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-mono"
        >
          <Link href="/generate-program">
            Generate Your Own Custom Program
            <SparklesIcon className="ml-2 w-4 h-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
