export interface PlanFormInput {
  age: number;
  heightCm: number;
  weightKg: number;
  fitnessGoal: "Weight Loss" | "Muscle Gain" | "Strength" | "General Fitness";
  fitnessLevel: "Beginner" | "Intermediate" | "Advanced";
  workoutDays: number;
  injuries: string;
  dietaryRestrictions: "None" | "Vegetarian" | "Vegan" | "Lactose-Free" | "Gluten-Free" | "Keto";
}

export interface GeneratedWorkoutPlan {
  schedule: string[];
  exercises: Array<{
    day: string;
    routines: Array<{
      name: string;
      sets: number;
      reps: number;
      description?: string;
    }>;
  }>;
}

export interface GeneratedDietPlan {
  dailyCalories: number;
  meals: Array<{
    name: string;
    foods: string[];
  }>;
}

export interface LocalPlanRecord {
  _id: string;
  userId: string;
  name: string;
  workoutPlan: GeneratedWorkoutPlan;
  dietPlan: GeneratedDietPlan;
  isActive: boolean;
  source: "local";
}

const DAY_SCHEDULES: Record<number, string[]> = {
  2: ["Monday", "Thursday"],
  3: ["Monday", "Wednesday", "Friday"],
  4: ["Monday", "Tuesday", "Thursday", "Friday"],
  5: ["Monday", "Tuesday", "Wednesday", "Friday", "Saturday"],
  6: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

function getRepsAndSets(goal: PlanFormInput["fitnessGoal"], level: PlanFormInput["fitnessLevel"]) {
  const baseSets = level === "Beginner" ? 3 : level === "Intermediate" ? 4 : 4;
  switch (goal) {
    case "Strength":
      return { sets: baseSets, reps: level === "Beginner" ? 8 : 6 };
    case "Muscle Gain":
      return { sets: baseSets, reps: 10 };
    case "Weight Loss":
      return { sets: 3, reps: 15 };
    default:
      return { sets: 3, reps: 12 };
  }
}

export function generatePersonalizedPlan(input: PlanFormInput): {
  name: string;
  workoutPlan: GeneratedWorkoutPlan;
  dietPlan: GeneratedDietPlan;
} {
  const daysCount = Math.min(6, Math.max(2, Math.round(input.workoutDays) || 3));
  const schedule = DAY_SCHEDULES[daysCount] ?? DAY_SCHEDULES[3];
  const { sets, reps } = getRepsAndSets(input.fitnessGoal, input.fitnessLevel);
  const injuryText = input.injuries.toLowerCase();
  const kneeSensitive = injuryText.includes("knee");
  const backSensitive = injuryText.includes("back");
  const shoulderSensitive = injuryText.includes("shoulder");

  const pushExercises = [
    { name: shoulderSensitive ? "Incline Push-Ups" : "Push-Ups", sets, reps },
    { name: "Dumbbell Shoulder Press", sets, reps },
    { name: "Chest Flyes", sets: 3, reps: Math.max(10, reps) },
    { name: "Tricep Dips", sets: 3, reps: Math.max(10, reps) },
  ];

  const legExercises = [
    { name: kneeSensitive ? "Glute Bridges" : "Bodyweight Squats", sets, reps },
    { name: kneeSensitive ? "Step-Ups (Low Box)" : "Reverse Lunges", sets: 3, reps: 12 },
    { name: "Romanian Deadlifts", sets, reps },
    { name: "Standing Calf Raises", sets: 3, reps: 15 },
  ];

  const pullCoreExercises = [
    { name: "Bent-Over Dumbbell Rows", sets, reps },
    { name: "Superman Pulls", sets: 3, reps: 12 },
    { name: "Bicep Curls", sets: 3, reps: 12 },
    { name: backSensitive ? "Dead Bug Core Hold" : "Plank Hold (Seconds)", sets: 3, reps: 30 },
  ];

  const fullBodyMix = [
    { name: shoulderSensitive ? "Incline Push-Ups" : "Push-Ups", sets, reps },
    { name: kneeSensitive ? "Glute Bridges" : "Squats", sets, reps },
    { name: "Dumbbell Rows", sets, reps },
    { name: backSensitive ? "Bird-Dog Core" : "Mountain Climbers", sets: 3, reps: 15 },
    { name: "Yoga Tree & Cobra Flow (Seconds)", sets: 2, reps: 30 },
  ];

  const yogaMobilityDay = [
    { name: "Yoga Downward Dog Hold (Seconds)", sets: 3, reps: 30 },
    { name: "Yoga Warrior III Balance (Seconds)", sets: 3, reps: 25 },
    { name: "Yoga Cobra Stretch (Seconds)", sets: 3, reps: 30 },
    { name: "Yoga Chair Hold (Seconds)", sets: 3, reps: 30 },
  ];

  const templates =
    daysCount === 2
      ? [fullBodyMix, [...pullCoreExercises, ...yogaMobilityDay.slice(0, 2)]]
      : daysCount === 3
        ? [pushExercises, legExercises, pullCoreExercises]
        : daysCount === 4
          ? [pushExercises, legExercises, pullCoreExercises, yogaMobilityDay]
          : daysCount === 5
            ? [pushExercises, legExercises, pullCoreExercises, fullBodyMix, yogaMobilityDay]
            : [
                pushExercises,
                legExercises,
                pullCoreExercises,
                pushExercises,
                legExercises,
                yogaMobilityDay,
              ];

  const exercises = schedule.map((day, idx) => ({
    day,
    routines: templates[idx % templates.length],
  }));

  // Mifflin-St Jeor estimate (neutral baseline)
  const bmr = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  const activityMult =
    daysCount >= 5 ? 1.55 : daysCount >= 3 ? 1.4 : 1.25;
  let dailyCalories = Math.round(bmr * activityMult);
  if (input.fitnessGoal === "Weight Loss") dailyCalories -= 350;
  if (input.fitnessGoal === "Muscle Gain" || input.fitnessGoal === "Strength") dailyCalories += 300;
  dailyCalories = Math.max(1400, Math.min(3600, Math.round(dailyCalories / 50) * 50));

  const meals = buildMeals(input.dietaryRestrictions, input.fitnessGoal);

  return {
    name: `${input.fitnessGoal} Plan - ${new Date().toLocaleDateString()}`,
    workoutPlan: { schedule, exercises },
    dietPlan: { dailyCalories, meals },
  };
}

function buildMeals(
  diet: PlanFormInput["dietaryRestrictions"],
  goal: PlanFormInput["fitnessGoal"]
): GeneratedDietPlan["meals"] {
  const highProtein = goal === "Muscle Gain" || goal === "Strength";

  switch (diet) {
    case "Vegan":
      return [
        { name: "Breakfast", foods: ["Oatmeal with soy milk, chia seeds & berries", "Green tea"] },
        { name: "Lunch", foods: ["Tofu & quinoa power bowl", "Mixed greens with tahini dressing"] },
        { name: "Snack", foods: ["Roasted chickpeas", "Apple with peanut butter"] },
        { name: "Dinner", foods: ["Lentil & spinach curry", "Brown rice", "Steamed broccoli"] },
      ];
    case "Vegetarian":
      return [
        {
          name: "Breakfast",
          foods: ["Greek yogurt parfait with oats & berries", "Almonds", "Black coffee or tea"],
        },
        { name: "Lunch", foods: ["Paneer or chickpea salad wrap", "Cucumber & mint raita"] },
        { name: "Snack", foods: ["Protein smoothie with banana", "Handful of walnuts"] },
        { name: "Dinner", foods: ["Vegetable lentil dal", "Quinoa or whole wheat roti", "Greens"] },
      ];
    case "Lactose-Free":
      return [
        { name: "Breakfast", foods: ["Oatmeal with almond milk & berries", "2 boiled eggs"] },
        { name: "Lunch", foods: ["Grilled chicken salad with olive oil", "Sweet potato"] },
        { name: "Snack", foods: ["Dairy-free protein shake", "Almonds & banana"] },
        { name: "Dinner", foods: ["Baked salmon", "Quinoa", "Roasted zucchini & peppers"] },
      ];
    case "Gluten-Free":
      return [
        { name: "Breakfast", foods: ["Scrambled eggs with spinach", "Gluten-free oats & berries"] },
        { name: "Lunch", foods: ["Grilled chicken & jasmine rice bowl", "Avocado salsa"] },
        { name: "Snack", foods: ["Greek yogurt with honey", "Mixed nuts"] },
        { name: "Dinner", foods: ["Baked salmon or lean beef", "Baked potato", "Steamed asparagus"] },
      ];
    case "Keto":
      return [
        { name: "Breakfast", foods: ["3-egg omelette with spinach & avocado", "Black coffee"] },
        { name: "Lunch", foods: ["Grilled chicken Caesar salad (no croutons)", "Olive oil"] },
        { name: "Snack", foods: ["Celery with almond butter", "Handful of macadamia nuts"] },
        { name: "Dinner", foods: ["Pan-seared salmon", "Garlic butter broccoli", "Side greens"] },
      ];
    default:
      return [
        {
          name: "Breakfast",
          foods: [
            highProtein ? "3 scrambled eggs & protein oatmeal" : "Oatmeal with berries & Greek yogurt",
            "Banana",
            "Water or black coffee",
          ],
        },
        {
          name: "Lunch",
          foods: [
            "Grilled chicken breast with rice or whole wheat wrap",
            "Mixed vegetable salad with olive oil",
          ],
        },
        {
          name: "Snack",
          foods: [
            highProtein ? "Whey protein shake & peanut butter toast" : "Apple with almond butter",
            "Greek yogurt",
          ],
        },
        {
          name: "Dinner",
          foods: ["Baked salmon or lean turkey", "Sweet potato or quinoa", "Steamed green veggies"],
        },
      ];
  }
}
