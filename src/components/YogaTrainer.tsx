"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl";
import * as poseDetection from "@tensorflow-models/pose-detection";
import {
  BookOpenIcon,
  CameraIcon,
  FlipHorizontal2Icon,
  PlayIcon,
  SparklesIcon,
  SquareIcon,
  TrophyIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";

import CornerElements from "@/components/CornerElements";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getYogaBestScores,
  getYogaHistory,
  saveYogaSession,
  updateYogaBestScore,
  type YogaSessionEntry,
} from "@/lib/storage";
import {
  drawPoint,
  drawSegment,
  KEYPOINT_CONNECTIONS,
  POINTS,
  YOGA_POSES,
  type YogaPoseInfo,
} from "@/lib/yoga-data";

function getCenterPoint(landmarks: tf.Tensor, leftPart: number, rightPart: number) {
  const left = tf.gather(landmarks, leftPart, 1);
  const right = tf.gather(landmarks, rightPart, 1);
  return tf.add(tf.mul(left, 0.5), tf.mul(right, 0.5));
}

function getPoseSize(landmarks: tf.Tensor, torsoSizeMultiplier = 2.5) {
  const hipsCenter = getCenterPoint(landmarks, POINTS.LEFT_HIP, POINTS.RIGHT_HIP);
  const shouldersCenter = getCenterPoint(landmarks, POINTS.LEFT_SHOULDER, POINTS.RIGHT_SHOULDER);
  const torsoSize = tf.norm(tf.sub(shouldersCenter, hipsCenter));
  let poseCenterNew = getCenterPoint(landmarks, POINTS.LEFT_HIP, POINTS.RIGHT_HIP);
  poseCenterNew = tf.expandDims(poseCenterNew, 1);
  poseCenterNew = tf.broadcastTo(poseCenterNew, [1, 17, 2]);
  const d = tf.gather(tf.sub(landmarks, poseCenterNew), 0, 0);
  const maxDist = tf.max(tf.norm(d, "euclidean", 0));
  return tf.maximum(tf.mul(torsoSize, torsoSizeMultiplier), maxDist);
}

function normalizePoseLandmarks(landmarks: tf.Tensor) {
  let poseCenter = getCenterPoint(landmarks, POINTS.LEFT_HIP, POINTS.RIGHT_HIP);
  poseCenter = tf.expandDims(poseCenter, 1);
  poseCenter = tf.broadcastTo(poseCenter, [1, 17, 2]);
  const centered = tf.sub(landmarks, poseCenter);
  const poseSize = getPoseSize(centered);
  return tf.div(centered, poseSize);
}

function landmarksToEmbedding(points: number[][]) {
  const expanded = tf.expandDims(tf.tensor2d(points, [17, 2]), 0);
  const normalized = normalizePoseLandmarks(expanded);
  return tf.reshape(normalized, [1, 34]);
}

export default function YogaTrainer() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const classifierRef = useRef<tf.LayersModel | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isRunningRef = useRef(false);
  const isBusyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isHoldingRef = useRef(false);
  const holdStartRef = useRef(0);
  const currentHoldRef = useRef(0);
  const currentPoseRef = useRef<YogaPoseInfo>(YOGA_POSES[0]);
  const soundEnabledRef = useRef(true);
  const mirrorRef = useRef(true);
  const thresholdRef = useRef(0.95);

  const [selectedPose, setSelectedPose] = useState<YogaPoseInfo>(YOGA_POSES[0]);
  const [isActive, setIsActive] = useState(false);
  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [poseTime, setPoseTime] = useState(0);
  const [bestScores, setBestScores] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<YogaSessionEntry[]>([]);
  const [confidence, setConfidence] = useState(0);
  const [isMatched, setIsMatched] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [thresholdPct, setThresholdPct] = useState(95);
  const [activeTab, setActiveTab] = useState("practice");

  useEffect(() => {
    currentPoseRef.current = selectedPose;
  }, [selectedPose]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    if (!soundEnabled && audioRef.current) {
      audioRef.current.pause();
    }
  }, [soundEnabled]);

  useEffect(() => {
    mirrorRef.current = mirrorCamera;
  }, [mirrorCamera]);

  useEffect(() => {
    thresholdRef.current = thresholdPct / 100;
  }, [thresholdPct]);

  useEffect(() => {
    setBestScores(getYogaBestScores());
    setHistory(getYogaHistory());
    audioRef.current = new Audio("/yoga-assets/audio/count.wav");
    audioRef.current.loop = true;

    return () => {
      stopSession();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopSession = useCallback(() => {
    isRunningRef.current = false;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (isHoldingRef.current && currentHoldRef.current >= 0.5) {
      const updatedHist = saveYogaSession(currentPoseRef.current.name, currentHoldRef.current);
      setHistory(updatedHist);
      const updatedBest = updateYogaBestScore(currentPoseRef.current.id, currentHoldRef.current);
      setBestScores({ ...updatedBest });
    }
    isHoldingRef.current = false;
    currentHoldRef.current = 0;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
    setIsMatched(false);
    setConfidence(0);
    setPoseTime(0);
    setLoadingText(null);
  }, []);

  const detectFrame = useCallback(async () => {
    if (!isRunningRef.current || isBusyRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const detector = detectorRef.current;
    const classifier = classifierRef.current;

    if (!video || !canvas || !detector || !classifier || video.readyState < 2) return;

    isBusyRef.current = true;
    try {
      const poses = await detector.estimatePoses(video);
      if (!isRunningRef.current) return;

      const vW = video.videoWidth || 640;
      const vH = video.videoHeight || 480;
      const rect = video.getBoundingClientRect();
      const dW = Math.max(1, Math.round(rect.width || vW));
      const dH = Math.max(1, Math.round(rect.height || vH));

      if (canvas.width !== dW || canvas.height !== dH) {
        canvas.width = dW;
        canvas.height = dH;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, dW, dH);

      if (!poses.length || !poses[0].keypoints?.length) {
        setConfidence(0);
        setIsMatched(false);
        return;
      }

      const keypoints = poses[0].keypoints;
      let notDetected = 0;
      const inputPoints: number[][] = keypoints.map((kp) => {
        if ((kp.score ?? 0) <= 0.4) notDetected += 1;
        return [kp.x, kp.y];
      });

      let score = 0;
      let matched = false;

      if (notDetected <= 4) {
        const probs = tf.tidy(() => {
          const emb = landmarksToEmbedding(inputPoints);
          const pred = classifier.predict(emb) as tf.Tensor;
          return Array.from(pred.dataSync());
        });
        const classIdx = currentPoseRef.current.classIndex;
        score = probs[classIdx] ?? 0;
        matched = score >= thresholdRef.current;
      }

      setConfidence(Math.round(score * 100));
      setIsMatched(matched);

      if (matched) {
        if (!isHoldingRef.current) {
          isHoldingRef.current = true;
          holdStartRef.current = Date.now();
          if (soundEnabledRef.current && audioRef.current) {
            void audioRef.current.play().catch(() => {});
          }
        }
        const elapsed = (Date.now() - holdStartRef.current) / 1000;
        currentHoldRef.current = elapsed;
        setPoseTime(elapsed);
        const poseId = currentPoseRef.current.id;
        setBestScores((prev) => {
          if (elapsed > (prev[poseId] ?? 0)) {
            return updateYogaBestScore(poseId, elapsed);
          }
          return prev;
        });
      } else {
        if (isHoldingRef.current) {
          if (currentHoldRef.current >= 0.5) {
            const updatedHist = saveYogaSession(
              currentPoseRef.current.name,
              currentHoldRef.current
            );
            setHistory(updatedHist);
          }
          isHoldingRef.current = false;
          currentHoldRef.current = 0;
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          }
        }
      }

      // Draw skeleton overlay aligned to mirrored/unmirrored video
      const scaleX = dW / vW;
      const scaleY = dH / vH;
      const skeletonColor = matched ? "#22c55e" : "#18cef2";

      ctx.save();
      if (mirrorRef.current) {
        ctx.translate(dW, 0);
        ctx.scale(-1, 1);
      }
      ctx.scale(scaleX, scaleY);

      keypoints.forEach((kp) => {
        if ((kp.score ?? 0) > 0.4 && kp.name !== "left_eye" && kp.name !== "right_eye") {
          drawPoint(ctx, kp.x, kp.y, 6, "#ffffff");
          const connections = KEYPOINT_CONNECTIONS[kp.name ?? ""] ?? [];
          connections.forEach((conn) => {
            const targetIdx = POINTS[conn.toUpperCase() as keyof typeof POINTS];
            const target = keypoints[targetIdx];
            if (target && (target.score ?? 0) > 0.4) {
              drawSegment(ctx, [kp.x, kp.y], [target.x, target.y], skeletonColor, 4);
            }
          });
        }
      });

      ctx.restore();
    } catch {
      // ignore transient errors
    } finally {
      isBusyRef.current = false;
    }
  }, []);

  const startSession = useCallback(async () => {
    setErrorText(null);
    setIsActive(true);
    setPoseTime(0);
    setConfidence(0);
    setIsMatched(false);
    isHoldingRef.current = false;
    currentHoldRef.current = 0;

    try {
      setLoadingText("Initializing TensorFlow.js WebGL...");
      await tf.setBackend("webgl");
      await tf.ready();

      if (!classifierRef.current) {
        setLoadingText("Loading Yoga Pose Classifier Model...");
        classifierRef.current = await tf.loadLayersModel("/yoga-assets/model/model.json");
      }

      if (!detectorRef.current) {
        setLoadingText("Loading MoveNet Thunder Pose Detector...");
        detectorRef.current = await poseDetection.createDetector(
          poseDetection.SupportedModels.MoveNet,
          { modelType: poseDetection.movenet.modelType.SINGLEPOSE_THUNDER }
        );
      }

      setLoadingText("Requesting camera access...");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setLoadingText(null);
      isRunningRef.current = true;
      timerRef.current = setInterval(() => {
        void detectFrame();
      }, 100);
    } catch (err) {
      console.error(err);
      stopSession();
      setErrorText(
        err instanceof Error
          ? err.message
          : "Unable to start webcam or load the yoga AI model."
      );
    }
  }, [detectFrame, stopSession]);

  const handleSelectPose = (pose: YogaPoseInfo) => {
    setSelectedPose(pose);
    setPoseTime(0);
    setConfidence(0);
    setIsMatched(false);
    isHoldingRef.current = false;
    currentHoldRef.current = 0;
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border border-border rounded-lg p-5 bg-card/80 backdrop-blur-sm">
        <div>
          <p className="font-mono text-xs text-primary tracking-wider mb-1">
            MODULE.02 // MOVENET THUNDER + 8-CLASS YOGA MODEL
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            AI Yoga <span className="text-primary">Trainer</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Guided practice for 7 yoga poses with real-time skeleton feedback & hold timers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSoundEnabled((prev) => !prev)}
            className="border-border hover:border-primary/50"
          >
            {soundEnabled ? (
              <Volume2Icon className="w-4 h-4 mr-1.5 text-primary" />
            ) : (
              <VolumeXIcon className="w-4 h-4 mr-1.5 text-muted-foreground" />
            )}
            Audio Cue
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMirrorCamera((prev) => !prev)}
            className="border-border hover:border-primary/50"
          >
            <FlipHorizontal2Icon className="w-4 h-4 mr-1.5 text-primary" />
            Mirror: {mirrorCamera ? "On" : "Off"}
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2 bg-card border border-border">
          <TabsTrigger
            value="practice"
            className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary font-mono"
          >
            <CameraIcon className="w-4 h-4 mr-2" />
            Live Practice
          </TabsTrigger>
          <TabsTrigger
            value="tutorials"
            className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary font-mono"
          >
            <BookOpenIcon className="w-4 h-4 mr-2" />
            Pose Tutorials
          </TabsTrigger>
        </TabsList>

        {/* LIVE PRACTICE TAB */}
        <TabsContent value="practice" className="space-y-6">
          {/* POSE SELECTOR STRIP */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {YOGA_POSES.map((pose) => {
              const selected = pose.id === selectedPose.id;
              return (
                <button
                  key={pose.id}
                  type="button"
                  onClick={() => handleSelectPose(pose)}
                  className={`rounded-lg border overflow-hidden text-left transition-all ${
                    selected
                      ? "border-primary bg-primary/15 shadow-[0_0_18px_rgba(24,206,242,0.18)]"
                      : "border-border bg-card/80 hover:border-primary/40"
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-black/50">
                    <img
                      src={pose.image}
                      alt={pose.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2">
                    <div
                      className={`text-xs font-semibold truncate ${
                        selected ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {pose.name}
                    </div>
                    <div className="text-[10px] font-mono text-muted-foreground">
                      Best: {(bestScores[pose.id] ?? 0).toFixed(1)}s
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {!isActive ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-5 relative bg-card/90 border-border overflow-hidden">
                <CornerElements />
                <div className="aspect-[4/3] bg-black/40 overflow-hidden">
                  <img
                    src={selectedPose.image}
                    alt={selectedPose.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <CardContent className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold">{selectedPose.name}</h2>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                      {selectedPose.difficulty}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-primary">{selectedPose.sanskrit}</p>
                  <p className="text-sm text-muted-foreground">{selectedPose.focus}</p>
                </CardContent>
              </Card>

              <Card className="lg:col-span-7 bg-card/90 border-border flex flex-col justify-between">
                <CardHeader>
                  <CardTitle className="font-mono text-primary">
                    Step-by-Step Instructions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {errorText && (
                    <div className="p-3 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive text-sm font-mono">
                      {errorText}
                    </div>
                  )}

                  <ol className="space-y-3 text-sm text-muted-foreground">
                    {selectedPose.instructions.map((step, i) => (
                      <li key={i} className="flex gap-3 p-3 rounded-lg border border-border bg-background/50">
                        <span className="font-mono text-primary font-bold shrink-0">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-border">
                    <div className="space-y-1 text-xs font-mono">
                      <label className="text-muted-foreground">
                        Match Sensitivity: <span className="text-primary">{thresholdPct}%</span>
                      </label>
                      <input
                        type="range"
                        min={75}
                        max={98}
                        value={thresholdPct}
                        onChange={(e) => setThresholdPct(Number(e.target.value))}
                        className="w-48 accent-[#18cef2] block"
                      />
                    </div>

                    <Button
                      size="lg"
                      onClick={() => void startSession()}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 font-mono px-8"
                    >
                      <PlayIcon className="w-5 h-5 mr-2" />
                      Start {selectedPose.name}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* LIVE CAMERA + CANVAS */}
              <div className="lg:col-span-8 space-y-4">
                <div
                  className={`relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-black border-2 transition-colors ${
                    isMatched
                      ? "border-green-500 shadow-[0_0_25px_rgba(34,197,94,0.35)]"
                      : "border-primary/40"
                  }`}
                >
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                    style={{ transform: mirrorCamera ? "scaleX(-1)" : undefined }}
                  />
                  <canvas
                    ref={canvasRef}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  />

                  {loadingText && (
                    <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20">
                      <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      <p className="font-mono text-sm text-primary">{loadingText}</p>
                    </div>
                  )}

                  {/* TOP HUD */}
                  <div className="absolute top-3 left-3 right-3 flex justify-between items-start pointer-events-none z-10">
                    <div className="bg-background/85 backdrop-blur-sm border border-border rounded-lg px-3 py-1.5 font-mono text-xs flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isMatched ? "bg-green-500 animate-pulse" : "bg-primary"
                        }`}
                      />
                      <span>{selectedPose.name.toUpperCase()}</span>
                    </div>

                    <div
                      className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold backdrop-blur-sm border ${
                        isMatched
                          ? "bg-green-500/20 border-green-500 text-green-400"
                          : "bg-background/85 border-border text-muted-foreground"
                      }`}
                    >
                      {isMatched ? "POSE MATCHED ✓" : "ALIGNING..."}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 bg-card/90 border border-border rounded-lg p-3">
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <label className="flex items-center gap-2 text-muted-foreground">
                      Threshold: <span className="text-primary">{thresholdPct}%</span>
                      <input
                        type="range"
                        min={75}
                        max={98}
                        value={thresholdPct}
                        onChange={(e) => setThresholdPct(Number(e.target.value))}
                        className="w-28 accent-[#18cef2]"
                      />
                    </label>
                  </div>

                  <Button
                    onClick={stopSession}
                    variant="outline"
                    className="border-destructive/60 text-destructive hover:bg-destructive/10 font-mono"
                  >
                    <SquareIcon className="w-4 h-4 mr-2" />
                    Stop Pose
                  </Button>
                </div>
              </div>

              {/* REFERENCE IMAGE + STATS */}
              <div className="lg:col-span-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Card className="bg-card/90 border-border text-center p-4">
                    <div className="text-[10px] font-mono text-muted-foreground uppercase">
                      Hold Time
                    </div>
                    <div className="text-3xl font-bold font-mono text-primary mt-1">
                      {poseTime.toFixed(1)}s
                    </div>
                  </Card>
                  <Card className="bg-card/90 border-border text-center p-4">
                    <div className="text-[10px] font-mono text-muted-foreground uppercase">
                      Best Hold
                    </div>
                    <div className="text-3xl font-bold font-mono text-foreground mt-1">
                      {(bestScores[selectedPose.id] ?? 0).toFixed(1)}s
                    </div>
                  </Card>
                </div>

                <Card className="bg-card/90 border-border p-4 space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-muted-foreground">POSE CONFIDENCE</span>
                    <span className={isMatched ? "text-green-400 font-bold" : "text-primary"}>
                      {confidence}%
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-background border border-border overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        isMatched ? "bg-green-500" : "bg-primary"
                      }`}
                      style={{ width: `${confidence}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground pt-1">
                    Skeleton turns <span className="text-green-400 font-semibold">green</span> when
                    confidence exceeds {thresholdPct}%.
                  </p>
                </Card>

                <Card className="bg-card/90 border-border overflow-hidden">
                  <div className="px-4 py-2 border-b border-border font-mono text-xs text-primary">
                    REFERENCE: {selectedPose.name.toUpperCase()}
                  </div>
                  <div className="aspect-[4/3] bg-black/40">
                    <img
                      src={selectedPose.image}
                      alt={selectedPose.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* RECENT YOGA SESSIONS */}
          {history.length > 0 && (
            <Card className="bg-card/90 border-border">
              <CardHeader className="pb-2">
                <CardTitle className="font-mono text-sm text-primary flex items-center gap-2">
                  <TrophyIcon className="w-4 h-4" />
                  Recent Yoga Holds
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {history.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="border border-border rounded-lg p-3 bg-background/50 flex justify-between items-center"
                    >
                      <div>
                        <div className="font-semibold text-sm">{item.pose}</div>
                        <div className="text-[10px] text-muted-foreground">{item.date}</div>
                      </div>
                      <span className="font-mono text-primary font-bold">
                        {item.holdSeconds.toFixed(1)}s
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* POSE TUTORIALS TAB */}
        <TabsContent value="tutorials" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {YOGA_POSES.map((pose) => (
              <Card key={pose.id} className="bg-card/90 border-border overflow-hidden flex flex-col">
                <div className="grid grid-cols-1 sm:grid-cols-5">
                  <div className="sm:col-span-2 bg-black/40 flex items-center justify-center">
                    <img
                      src={pose.image}
                      alt={pose.name}
                      className="w-full h-48 sm:h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-3 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold">{pose.name}</h3>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                        {pose.difficulty}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-primary">{pose.sanskrit}</p>
                    <p className="text-xs text-muted-foreground">{pose.focus}</p>
                    <ul className="space-y-1.5 text-xs text-muted-foreground pt-1">
                      {pose.instructions.slice(0, 3).map((step, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-primary font-mono">{i + 1}.</span>
                          <span className="line-clamp-2">{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="px-4 py-3 border-t border-border bg-background/40 flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">
                    Best hold: <span className="text-primary">{(bestScores[pose.id] ?? 0).toFixed(1)}s</span>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      handleSelectPose(pose);
                      setActiveTab("practice");
                    }}
                    className="border-primary/40 text-primary hover:bg-primary/10 font-mono text-xs"
                  >
                    <SparklesIcon className="w-3.5 h-3.5 mr-1.5" />
                    Select Pose
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
