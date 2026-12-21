export interface YogaPoseInfo {
  id: string; // matches model key order
  name: string; // clean display name
  sanskrit: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  focus: string;
  classIndex: number;
  image: string;
  instructions: string[];
}

export const YOGA_CLASS_NO: Record<string, number> = {
  Chair: 0,
  Cobra: 1,
  Dog: 2,
  No_Pose: 3,
  Shoulderstand: 4,
  Traingle: 5,
  Tree: 6,
  Warrior: 7,
};

export const YOGA_POSES: YogaPoseInfo[] = [
  {
    id: "Tree",
    name: "Tree",
    sanskrit: "Vrksasana",
    difficulty: "Beginner",
    focus: "Balance & Core Stability",
    classIndex: YOGA_CLASS_NO.Tree,
    image: "/yoga-assets/poses/tree.jpg",
    instructions: [
      "Get into position. Tree pose starts from mountain pose (Tadasana), with both feet planted firmly on the ground and your weight evenly distributed.",
      "Bend one leg at the knee. Keep your standing foot planted firmly, and slowly bend your opposite leg so the sole rests against your inner thigh or calf (avoid pressing directly on the knee).",
      "Lengthen your body. Clasp your hands together at your heart in Anjali Mudra (prayer position) or extend them overhead.",
      "Hold and repeat. Focus on a steady point ahead and breathe evenly. Exhale and switch sides when ready.",
    ],
  },
  {
    id: "Chair",
    name: "Chair",
    sanskrit: "Utkatasana",
    difficulty: "Beginner",
    focus: "Quads, Glutes & Posture",
    classIndex: YOGA_CLASS_NO.Chair,
    image: "/yoga-assets/poses/chair.jpg",
    instructions: [
      "Stand straight and tall with your feet slightly wider than hip-width apart and your arms at your sides.",
      "Inhale and lift your arms next to your ears, stretching them straight and parallel with shoulders relaxed and spine neutral.",
      "Exhale as you bend your knees, keeping your thighs and knees parallel. Lean your torso slightly forward while keeping your weight in your heels. Hold for 30–60 seconds.",
    ],
  },
  {
    id: "Cobra",
    name: "Cobra",
    sanskrit: "Bhujangasana",
    difficulty: "Beginner",
    focus: "Spine Mobility & Chest Opener",
    classIndex: YOGA_CLASS_NO.Cobra,
    image: "/yoga-assets/poses/cobra.jpg",
    instructions: [
      "Lie prone on the floor. Stretch your legs back with tops of the feet resting on the mat. Place your palms flat under your shoulders and hug your elbows in.",
      "On an inhalation, gently press through your hands to lift your chest off the floor while keeping your lower body grounded and tailbone anchored.",
      "Draw your shoulder blades back and lift through your sternum. Distribute the gentle backbend evenly along the spine.",
      "Hold for 15–30 seconds while breathing steadily. Exhale to release back down to the mat.",
    ],
  },
  {
    id: "Warrior",
    name: "Warrior III",
    sanskrit: "Virabhadrasana III",
    difficulty: "Intermediate",
    focus: "Balance, Legs & Back Strength",
    classIndex: YOGA_CLASS_NO.Warrior,
    image: "/yoga-assets/poses/warrior.jpg",
    instructions: [
      "Begin in a lunge with your front knee bent, back leg straight, and hips squared toward the front of the mat. Raise your arms overhead.",
      "Bring your hands together at heart center or keep them extended. Hinge forward as your back leg lifts straight behind you in line with your hips.",
      "Keep your standing leg strong without locking the knee. Reach your arms forward so your body forms a straight, balanced T-shape.",
    ],
  },
  {
    id: "Dog",
    name: "Downward Dog",
    sanskrit: "Adho Mukha Svanasana",
    difficulty: "Beginner",
    focus: "Hamstrings, Shoulders & Decompression",
    classIndex: YOGA_CLASS_NO.Dog,
    image: "/yoga-assets/poses/dog.jpg",
    instructions: [
      "Start on your hands and knees with hands slightly ahead of your shoulders and knees directly under your hips. Spread your fingers wide.",
      "Exhale and lift your knees off the floor, lengthening your tailbone toward the ceiling to form an inverted V-shape.",
      "Gently press your thighs back and stretch your heels toward the mat. Straighten your knees comfortably without locking them.",
      "Keep your arms strong, head relaxed between your upper arms, and hold for 10 or more steady breaths.",
    ],
  },
  {
    id: "Traingle",
    name: "Triangle",
    sanskrit: "Trikonasana",
    difficulty: "Intermediate",
    focus: "Flexibility, Core & Side Body",
    classIndex: YOGA_CLASS_NO.Traingle,
    image: "/yoga-assets/poses/traingle.jpg",
    instructions: [
      "Stand with your feet wide apart (3–4 feet). Turn one foot out 90 degrees and raise your arms out to the sides in a T-shape.",
      "Keep both legs straight and hinge at the hip over your front leg as your torso reaches long to the side.",
      "Lower your front hand to your shin, ankle, or the floor beside your foot. Extend your opposite arm straight overhead and gaze up gently.",
    ],
  },
  {
    id: "Shoulderstand",
    name: "Shoulderstand",
    sanskrit: "Salamba Sarvangasana",
    difficulty: "Advanced",
    focus: "Inversion, Core & Circulation",
    classIndex: YOGA_CLASS_NO.Shoulderstand,
    image: "/yoga-assets/poses/shoulderstand.jpg",
    instructions: [
      "Start on folded blankets or a cushioned mat, aligning your shoulders firmly on the support with knees bent and feet on the floor.",
      "Lift your hips off the mat into a bridge, support your lower back with bent elbows and palms, and extend one leg then the other straight upward.",
      "Keep your neck straight and gaze upward—never turn your head side to side while inverted.",
      "Align your hips over your shoulders and feet over your hips. Hold comfortably for up to 10 slow breaths.",
    ],
  },
];

export const POINTS = {
  NOSE: 0,
  LEFT_EYE: 1,
  RIGHT_EYE: 2,
  LEFT_EAR: 3,
  RIGHT_EAR: 4,
  LEFT_SHOULDER: 5,
  RIGHT_SHOULDER: 6,
  LEFT_ELBOW: 7,
  RIGHT_ELBOW: 8,
  LEFT_WRIST: 9,
  RIGHT_WRIST: 10,
  LEFT_HIP: 11,
  RIGHT_HIP: 12,
  LEFT_KNEE: 13,
  RIGHT_KNEE: 14,
  LEFT_ANKLE: 15,
  RIGHT_ANKLE: 16,
} as const;

export const KEYPOINT_CONNECTIONS: Record<string, string[]> = {
  nose: ["left_ear", "right_ear"],
  left_ear: ["left_shoulder"],
  right_ear: ["right_shoulder"],
  left_shoulder: ["right_shoulder", "left_elbow", "left_hip"],
  right_shoulder: ["right_elbow", "right_hip"],
  left_elbow: ["left_wrist"],
  right_elbow: ["right_wrist"],
  left_hip: ["left_knee", "right_hip"],
  right_hip: ["right_knee"],
  left_knee: ["left_ankle"],
  right_knee: ["right_ankle"],
};

export function drawSegment(
  ctx: CanvasRenderingContext2D,
  [mx, my]: [number, number],
  [tx, ty]: [number, number],
  color: string,
  lineWidth = 4
) {
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(tx, ty);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function drawPoint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}
