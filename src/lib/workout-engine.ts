import type { Keypoint } from "@tensorflow-models/pose-detection";

export interface AngleRange {
  min: number;
  max: number;
}

export interface AnglePointConfig {
  spouseIdx: [number, number];
  rangeAngle: AngleRange[];
}

export interface RulesCountConfig {
  nameWorkout: string;
  nameStage: string[];
  pathImageStage: string[];
  pathAudioStage: string[];
  anglePoint: Record<string, AnglePointConfig>;
}

export interface WorkoutRuleFile {
  poseDetectorConfig: {
    model: string;
    detectorConfig: Record<string, unknown>;
    estimationConfig: Record<string, unknown>;
  };
  classifierConfig: {
    path: string;
    label: string[];
  };
  rulesCountConfig: RulesCountConfig;
}

export interface WorkoutStageState {
  idStage: number;
  nameStage: string;
}

export interface ObservedStage {
  idStage: number;
  nameStage: string;
  sum: number;
  detail: Record<string, { name: string; angle: number }>;
}

export interface WorkoutCatalog {
  nameWorkout: string[];
  slugWorkout: string[];
  duration: string[];
}

export const SKELETON_EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [5, 6],
  [5, 7],
  [5, 11],
  [6, 8],
  [6, 12],
  [7, 9],
  [8, 10],
  [11, 12],
  [11, 13],
  [12, 14],
  [13, 15],
  [14, 16],
];

export const KEYPOINT_CSV_HEADER = [
  "nose_x",
  "nose_y",
  "left_eye_x",
  "left_eye_y",
  "right_eye_x",
  "right_eye_y",
  "left_ear_x",
  "left_ear_y",
  "right_ear_x",
  "right_ear_y",
  "left_shoulder_x",
  "left_shoulder_y",
  "right_shoulder_x",
  "right_shoulder_y",
  "left_elbow_x",
  "left_elbow_y",
  "right_elbow_x",
  "right_elbow_y",
  "left_wrist_x",
  "left_wrist_y",
  "right_wrist_x",
  "right_wrist_y",
  "left_hip_x",
  "left_hip_y",
  "right_hip_x",
  "right_hip_y",
  "left_knee_x",
  "left_knee_y",
  "right_knee_x",
  "right_knee_y",
  "left_ankle_x",
  "left_ankle_y",
  "right_ankle_x",
  "right_ankle_y",
];

export function downloadKeypointsCSV(rows: number[][]): void {
  const lines = [KEYPOINT_CSV_HEADER.join(","), ...rows.map((row) => row.join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `flexit-keypoints-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export class RepCounter {
  public count = 0;
  public rules: RulesCountConfig | null = null;
  public lastStage: WorkoutStageState | null = null;
  public nextStage: WorkoutStageState | null = null;
  public currStage: (WorkoutStageState & { statusStage: "FULL" | "PARTIAL" }) | null = null;
  private obsStages: ObservedStage[] = [];
  private sumObsPoints = 0;

  setup(rules: RulesCountConfig): void {
    this.rules = rules;
    this.reset();
  }

  reset(): void {
    this.count = 0;
    this.lastStage = null;
    this.nextStage = null;
    this.currStage = null;
    this.initObsStages();
  }

  private initObsStages(): void {
    this.obsStages = [];
    this.sumObsPoints = 0;
    if (!this.rules) return;
    this.rules.nameStage.forEach((stage, idx) => {
      this.obsStages.push({
        idStage: idx,
        nameStage: stage,
        sum: 0,
        detail: {},
      });
    });
    this.obsStages.push({
      idStage: -1,
      nameStage: "None",
      sum: 0,
      detail: {},
    });
  }

  /**
   * Process keypoints, draw angle arcs + skeleton on canvas, and return rep/stage events.
   */
  processFrame(
    ctx: CanvasRenderingContext2D,
    keypoints: Keypoint[],
    currClass: string,
    isActive: boolean,
    scaleX: number,
    scaleY: number,
    flipX: boolean,
    canvasWidth: number,
    canvasHeight: number
  ): {
    xyPoints: number[];
    repIncremented: boolean;
    stageChangedTo: WorkoutStageState | null;
    advice: string[];
  } {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.save();
    if (flipX) {
      ctx.translate(canvasWidth, 0);
      ctx.scale(-1, 1);
    }
    ctx.scale(scaleX, scaleY);

    const xyPoints: number[] = [];
    keypoints.forEach((p) => {
      xyPoints.push(p.x, p.y);
    });

    const angleLabels: Array<{ text: string; x: number; y: number }> = [];
    let repIncremented = false;
    let stageChangedTo: WorkoutStageState | null = null;

    if (this.rules && isActive && currClass === this.rules.nameWorkout) {
      this.initObsStages();

      ctx.beginPath();
      ctx.fillStyle = "rgba(24, 206, 242, 0.35)";
      keypoints.forEach((oriPoint, idx) => {
        const cfg = this.rules?.anglePoint[String(idx)];
        if (!cfg) return;
        const pointA = keypoints[cfg.spouseIdx[0]];
        const pointB = keypoints[cfg.spouseIdx[1]];
        if (!pointA || !pointB) return;

        let gradA = Math.atan2(pointA.y - oriPoint.y, pointA.x - oriPoint.x);
        let gradB = Math.atan2(pointB.y - oriPoint.y, pointB.x - oriPoint.x);
        let degAngle = Math.floor(((gradB - gradA) / Math.PI) * 180 + 360) % 360;

        if (degAngle > 180) {
          degAngle = 360 - degAngle;
          const tmp = gradA;
          gradA = gradB;
          gradB = tmp;
        }

        ctx.moveTo(oriPoint.x, oriPoint.y);
        ctx.arc(oriPoint.x, oriPoint.y, 20, gradA, gradB);
        ctx.fill();

        angleLabels.push({
          text: `${degAngle}°`,
          x: oriPoint.x + 8,
          y: oriPoint.y - 6,
        });

        this.sumObsPoints += 1;
        let matched = false;
        cfg.rangeAngle.forEach((range, stageIdx) => {
          if (degAngle >= range.min && degAngle <= range.max && this.obsStages[stageIdx]) {
            this.obsStages[stageIdx].sum += 1;
            this.obsStages[stageIdx].detail[String(idx)] = {
              name: oriPoint.name ?? `joint_${idx}`,
              angle: degAngle,
            };
            matched = true;
          }
        });
        if (!matched) {
          const noneStage = this.obsStages[this.obsStages.length - 1];
          noneStage.sum += 1;
          noneStage.detail[String(idx)] = {
            name: oriPoint.name ?? `joint_${idx}`,
            angle: degAngle,
          };
        }
      });

      if (this.obsStages.length > 0 && this.sumObsPoints > 0) {
        const sorted = [...this.obsStages].sort((a, b) => b.sum - a.sum);
        const top = sorted[0];
        const statusStage = top.sum === this.sumObsPoints ? "FULL" : "PARTIAL";
        this.currStage = {
          statusStage,
          idStage: top.idStage,
          nameStage: top.nameStage,
        };

        if (
          statusStage === "FULL" &&
          top.nameStage !== "None" &&
          this.currStage.nameStage !== this.lastStage?.nameStage &&
          this.currStage.idStage === this.rules.nameStage.length - 1
        ) {
          this.count += 1;
          repIncremented = true;
        }

        if (
          statusStage === "FULL" &&
          top.nameStage !== "None" &&
          (!this.lastStage || this.lastStage.nameStage !== top.nameStage)
        ) {
          this.lastStage = { idStage: top.idStage, nameStage: top.nameStage };
          const nextId =
            this.lastStage.idStage + 1 !== this.rules.nameStage.length
              ? this.lastStage.idStage + 1
              : 0;
          this.nextStage = {
            idStage: nextId,
            nameStage: this.rules.nameStage[nextId],
          };
          stageChangedTo = this.nextStage;
        }
      }
    }

    // Draw skeleton lines
    const threshold = 0.3;
    ctx.beginPath();
    ctx.lineWidth = 3;
    ctx.strokeStyle =
      isActive && this.rules && currClass === this.rules.nameWorkout
        ? "#18cef2"
        : "rgba(255,255,255,0.75)";

    for (const [a, b] of SKELETON_EDGES) {
      const kpA = keypoints[a];
      const kpB = keypoints[b];
      if ((kpA?.score ?? 0) > threshold && (kpB?.score ?? 0) > threshold) {
        ctx.moveTo(kpA.x, kpA.y);
        ctx.lineTo(kpB.x, kpB.y);
      }
    }
    ctx.stroke();

    // Draw skeleton keypoints
    keypoints.forEach((p) => {
      if ((p.score ?? 0) > threshold) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, 2 * Math.PI);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#0a0c14";
        ctx.stroke();
      }
    });

    ctx.restore();

    // Draw angle degree text upright (unflipped!)
    if (angleLabels.length > 0) {
      ctx.save();
      ctx.font = "bold 12px monospace";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#0a0c14";
      ctx.lineWidth = 3;
      for (const lbl of angleLabels) {
        const drawX = flipX ? canvasWidth - lbl.x * scaleX : lbl.x * scaleX;
        const drawY = lbl.y * scaleY;
        ctx.strokeText(lbl.text, drawX, drawY);
        ctx.fillText(lbl.text, drawX, drawY);
      }
      ctx.restore();
    }

    const advice = isActive ? this.getAdvice() : [];
    return { xyPoints, repIncremented, stageChangedTo, advice };
  }

  getAdvice(): string[] {
    if (!this.rules || !this.nextStage) return [];
    const targetStage = this.obsStages[this.nextStage.idStage];
    if (!targetStage) return [];
    const tips: string[] = [];

    this.obsStages.forEach((stage) => {
      if (stage.nameStage === this.nextStage?.nameStage) return;
      Object.entries(stage.detail).forEach(([idKeypoint, info]) => {
        if (idKeypoint in targetStage.detail) return;
        const cfg = this.rules?.anglePoint[idKeypoint];
        const range = cfg?.rangeAngle[this.nextStage!.idStage];
        if (!range) return;
        const niceName = info.name
          .split("_")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ");
        tips.push(
          `${niceName} (${info.angle}°) should be between ${range.min}° and ${range.max}°`
        );
      });
    });

    return tips;
  }
}
