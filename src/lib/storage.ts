export interface WorkoutScoreEntry {
  id: number;
  nameWorkout: string;
  duration: string;
  repetition: number;
  date: string;
}

export interface WorkoutSettings {
  currWorkout: string;
  currDuration: string;
  isAudioEffect: boolean;
  isFlipCamera: boolean;
  isDirectionSign: boolean;
  isDeveloperMode: boolean;
}

export interface YogaSessionEntry {
  id: number;
  pose: string;
  holdSeconds: number;
  date: string;
}

import type { LocalPlanRecord } from "./plan-generator";

const WORKOUT_SCORES_KEY = "DBWOScore";
const WORKOUT_SETTINGS_KEY = "DBWOSettings";
const YOGA_BEST_KEY = "FlexitYogaBest";
const YOGA_HISTORY_KEY = "FlexitYogaHistory";
const LOCAL_PLANS_KEY = "FlexitLocalPlans";

export const DEFAULT_WORKOUT_SETTINGS: WorkoutSettings = {
  currWorkout: "push-up",
  currDuration: "1 Minutes",
  isAudioEffect: true,
  isFlipCamera: true,
  isDirectionSign: true,
  isDeveloperMode: false,
};

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getWorkoutScores(): WorkoutScoreEntry[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(WORKOUT_SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWorkoutScore(entry: Omit<WorkoutScoreEntry, "id" | "date">): WorkoutScoreEntry[] {
  const existing = getWorkoutScores();
  const next: WorkoutScoreEntry[] = [
    {
      id: Date.now(),
      ...entry,
      date: new Date().toLocaleString(),
    },
    ...existing,
  ];
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(WORKOUT_SCORES_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function getWorkoutSettings(): WorkoutSettings {
  if (!canUseStorage()) return DEFAULT_WORKOUT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(WORKOUT_SETTINGS_KEY);
    if (!raw) return DEFAULT_WORKOUT_SETTINGS;
    return { ...DEFAULT_WORKOUT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_WORKOUT_SETTINGS;
  }
}

export function saveWorkoutSettings(settings: Partial<WorkoutSettings>): WorkoutSettings {
  const merged = { ...getWorkoutSettings(), ...settings };
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(WORKOUT_SETTINGS_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  }
  return merged;
}

export function getYogaBestScores(): Record<string, number> {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(YOGA_BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function updateYogaBestScore(pose: string, seconds: number): Record<string, number> {
  const scores = getYogaBestScores();
  const rounded = Number(seconds.toFixed(2));
  if ((scores[pose] ?? 0) < rounded) {
    scores[pose] = rounded;
    if (canUseStorage()) {
      try {
        window.localStorage.setItem(YOGA_BEST_KEY, JSON.stringify(scores));
      } catch {
        // ignore
      }
    }
  }
  return scores;
}

export function getYogaHistory(): YogaSessionEntry[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(YOGA_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveYogaSession(pose: string, holdSeconds: number): YogaSessionEntry[] {
  if (holdSeconds < 0.5) return getYogaHistory();
  const existing = getYogaHistory();
  const next: YogaSessionEntry[] = [
    {
      id: Date.now(),
      pose,
      holdSeconds: Number(holdSeconds.toFixed(2)),
      date: new Date().toLocaleString(),
    },
    ...existing.slice(0, 49),
  ];
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(YOGA_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function getLocalPlans(userId?: string): LocalPlanRecord[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return userId ? parsed.filter((p: LocalPlanRecord) => p.userId === userId) : parsed;
  } catch {
    return [];
  }
}

export function saveLocalPlan(
  plan: Omit<LocalPlanRecord, "_id" | "isActive" | "source">
): LocalPlanRecord {
  const existing = getLocalPlans();
  const updated = existing.map((p) =>
    p.userId === plan.userId ? { ...p, isActive: false } : p
  );
  const created: LocalPlanRecord = {
    _id: `local-${Date.now()}`,
    ...plan,
    isActive: true,
    source: "local",
  };
  const next = [created, ...updated].slice(0, 20);
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(LOCAL_PLANS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return created;
}
