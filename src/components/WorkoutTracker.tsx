"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl";
import * as poseDetection from "@tensorflow-models/pose-detection";
import {
  ActivityIcon,
  CameraIcon,
  CheckCircle2Icon,
  HelpCircleIcon,
  Maximize2Icon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SettingsIcon,
  SquareIcon,
  TrophyIcon,
  UploadIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";

import CornerElements from "@/components/CornerElements";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getWorkoutScores,
  getWorkoutSettings,
  saveWorkoutScore,
  saveWorkoutSettings,
  type WorkoutScoreEntry,
  type WorkoutSettings,
} from "@/lib/storage";
import { SoundEffect } from "@/lib/workout-audio";
import {
  downloadKeypointsCSV,
  RepCounter,
  type WorkoutCatalog,
  type WorkoutRuleFile,
} from "@/lib/workout-engine";

function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = String(Math.floor(safe / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export default function WorkoutTracker() {
  const searchParams = useSearchParams();
  const initialExerciseParam = searchParams.get("exercise");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const classifierRef = useRef<tf.LayersModel | null>(null);
  const ruleRef = useRef<WorkoutRuleFile | null>(null);
  const counterRef = useRef<RepCounter>(new RepCounter());

  const isLoopingRef = useRef(false);
  const isActiveSessionRef = useRef(false);
  const currClassRef = useRef("");
  const frameCountRef = useRef(0);
  const fpsTimesRef = useRef<number[]>([]);
  const frameClassifyRef = useRef(6);
  const recordedRowsRef = useRef<number[][]>([]);
  const isRecordingRef = useRef(false);
  const settingsRef = useRef<WorkoutSettings | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  // Audio effects
  const audioRefs = useRef<{
    count: SoundEffect | null;
    start: SoundEffect | null;
    done: SoundEffect | null;
    one: SoundEffect | null;
    two: SoundEffect | null;
    three: SoundEffect | null;
    stages: Record<string, SoundEffect>;
  }>({
    count: null,
    start: null,
    done: null,
    one: null,
    two: null,
    three: null,
    stages: {},
  });

  const [catalog, setCatalog] = useState<WorkoutCatalog>({
    nameWorkout: ["Push Up", "Squat"],
    slugWorkout: ["push-up", "squat"],
    duration: ["1 Minutes", "3 Minutes", "5 Minutes", "7 Minutes"],
  });

  const [settings, setSettings] = useState<WorkoutSettings>({
    currWorkout: initialExerciseParam === "squat" ? "squat" : "push-up",
    currDuration: "1 Minutes",
    isAudioEffect: true,
    isFlipCamera: true,
    isDirectionSign: true,
    isDeveloperMode: false,
  });

  const [scores, setScores] = useState<WorkoutScoreEntry[]>([]);
  const [stage, setStage] = useState<"setup" | "session" | "result">("setup");
  const [sourceMode, setSourceMode] = useState<"webcam" | "video">("webcam");
  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [reps, setReps] = useState(0);
  const [confidence, setConfidence] = useState(0);
  const [detectedLabel, setDetectedLabel] = useState("—");
  const [fps, setFps] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(true);
  const [hasStarted, setHasStarted] = useState(false);
  const [nextStageLabel, setNextStageLabel] = useState<string | null>(null);
  const [nextStageImg, setNextStageImg] = useState<string | null>(null);
  const [advice, setAdvice] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [showScores, setShowScores] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [lastResult, setLastResult] = useState<{
    workout: string;
    duration: string;
    reps: number;
  } | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Load saved settings, scores, and catalog on mount
  useEffect(() => {
    const savedSettings = getWorkoutSettings();
    if (initialExerciseParam === "push-up" || initialExerciseParam === "squat") {
      savedSettings.currWorkout = initialExerciseParam;
    }
    setSettings(savedSettings);
    setScores(getWorkoutScores());

    fetch("/workout-assets/mock-data/workout.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.slugWorkout && data?.duration) {
          setCatalog({
            nameWorkout: data.nameWorkout,
            slugWorkout: data.slugWorkout,
            duration: data.duration,
          });
        }
      })
      .catch(() => {
        // Keep defaults
      });

    // Preload common audio cues
    const audioMap = audioRefs.current;
    audioMap.count = new SoundEffect("/workout-assets/audio/count-from-pixabay.webm");
    audioMap.start = new SoundEffect("/workout-assets/audio/start-from-google-translate.webm");
    audioMap.done = new SoundEffect("/workout-assets/audio/done-from-freesound.webm");
    audioMap.one = new SoundEffect("/workout-assets/audio/one-from-google-translate.webm");
    audioMap.two = new SoundEffect("/workout-assets/audio/two-from-google-translate.webm");
    audioMap.three = new SoundEffect("/workout-assets/audio/three-from-google-translate.webm");

    Object.values(audioMap).forEach((item) => {
      if (item instanceof SoundEffect) {
        void item.load();
      }
    });

    return () => {
      stopAllMedia();
      audioMap.count?.dispose();
      audioMap.start?.dispose();
      audioMap.done?.dispose();
      audioMap.one?.dispose();
      audioMap.two?.dispose();
      audioMap.three?.dispose();
      Object.values(audioMap.stages).forEach((s) => s.dispose());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialExerciseParam]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopAllMedia = useCallback(() => {
    isLoopingRef.current = false;
    isActiveSessionRef.current = false;
    stopTimer();
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, [stopTimer]);

  const finishSession = useCallback(
    (playDoneSound = true) => {
      isActiveSessionRef.current = false;
      setIsPaused(true);
      setHasStarted(false);
      setCountdown(null);
      stopTimer();

      const workoutName = ruleRef.current?.rulesCountConfig.nameWorkout ?? settingsRef.current?.currWorkout ?? "Workout";
      const durationLabel = settingsRef.current?.currDuration ?? "1 Minutes";
      const finalReps = counterRef.current.count;

      if (playDoneSound && settingsRef.current?.isAudioEffect) {
        audioRefs.current.done?.play();
      }

      const updatedScores = saveWorkoutScore({
        nameWorkout: workoutName,
        duration: durationLabel,
        repetition: finalReps,
      });
      setScores(updatedScores);
      setLastResult({
        workout: workoutName,
        duration: durationLabel,
        reps: finalReps,
      });
      setStage("result");
    },
    [stopTimer]
  );

  const runDetectionLoop = useCallback(() => {
    if (!isLoopingRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const detector = detectorRef.current;
    const classifier = classifierRef.current;
    const rule = ruleRef.current;

    if (!video || !canvas || !detector || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(runDetectionLoop);
      return;
    }

    const vW = video.videoWidth || 640;
    const vH = video.videoHeight || 360;
    const rect = video.getBoundingClientRect();
    const displayW = Math.max(1, Math.round(rect.width || vW));
    const displayH = Math.max(1, Math.round(rect.height || vH));

    if (canvas.width !== displayW || canvas.height !== displayH) {
      canvas.width = displayW;
      canvas.height = displayH;
    }

    const ctx = canvas.getContext("2d");
    const scaleX = displayW / vW;
    const scaleY = displayH / vH;
    const flipX = sourceMode === "webcam" && Boolean(settingsRef.current?.isFlipCamera);

    detector
      .estimatePoses(video)
      .then((poses) => {
        if (!isLoopingRef.current || !ctx) return;

        if (poses.length > 0 && poses[0].keypoints?.length > 0) {
          const { xyPoints, repIncremented, stageChangedTo, advice: newAdvice } =
            counterRef.current.processFrame(
              ctx,
              poses[0].keypoints,
              currClassRef.current,
              isActiveSessionRef.current,
              scaleX,
              scaleY,
              flipX,
              displayW,
              displayH
            );

          if (isRecordingRef.current && xyPoints.length === 34) {
            recordedRowsRef.current.push(xyPoints);
          }

          if (repIncremented) {
            setReps(counterRef.current.count);
            if (settingsRef.current?.isAudioEffect) {
              audioRefs.current.count?.play();
            }
          }

          if (stageChangedTo && rule) {
            setNextStageLabel(stageChangedTo.nameStage);
            setNextStageImg(rule.rulesCountConfig.pathImageStage[stageChangedTo.idStage] ?? null);
            if (settingsRef.current?.isAudioEffect) {
              audioRefs.current.stages[stageChangedTo.nameStage]?.play();
            }
          }

          if (isActiveSessionRef.current && frameCountRef.current % 10 === 0) {
            setAdvice(newAdvice);
          }

          if (
            classifier &&
            rule &&
            xyPoints.length === 34 &&
            frameCountRef.current % Math.max(1, frameClassifyRef.current) === 0
          ) {
            const normalized = xyPoints.map((val, idx) => (idx % 2 === 0 ? val / vW : val / vH));
            const probs = tf.tidy(() => {
              const input = tf.tensor2d([normalized], [1, 34]);
              const output = classifier.predict(input) as tf.Tensor;
              return Array.from(output.dataSync());
            });
            const labels = rule.classifierConfig.label;
            if (probs.length >= 2) {
              const isWorkout = probs[1] >= probs[0];
              currClassRef.current = isWorkout ? labels[1] : labels[0];
              setDetectedLabel(currClassRef.current);
              setConfidence(Math.round(probs[1] * 100));
            }
          }
        } else if (ctx) {
          ctx.clearRect(0, 0, displayW, displayH);
        }

        // Track FPS
        const now = performance.now();
        const times = fpsTimesRef.current;
        while (times.length > 0 && times[0] <= now - 1000) {
          times.shift();
        }
        times.push(now);
        const currentFps = times.length;
        frameCountRef.current += 1;

        if (currentFps < 15) frameClassifyRef.current = Math.max(1, Math.ceil(currentFps / 3));
        else if (currentFps < 30) frameClassifyRef.current = Math.floor(currentFps / 5);
        else if (currentFps < 45) frameClassifyRef.current = Math.floor(currentFps / 7);
        else frameClassifyRef.current = Math.floor(currentFps / 10);

        if (frameCountRef.current % 12 === 0) {
          setFps(currentFps);
        }
      })
      .catch(() => {
        // Ignore transient frame errors
      })
      .finally(() => {
        if (isLoopingRef.current) {
          rafRef.current = requestAnimationFrame(runDetectionLoop);
        }
      });
  }, [sourceMode]);

  const loadModelsAndRule = useCallback(async (slug: string) => {
    setLoadingText("Loading workout rules...");
    const resp = await fetch(`/workout-assets/rules/${slug}.json`);
    if (!resp.ok) {
      throw new Error(`Failed to load rules for ${slug}`);
    }
    const rule: WorkoutRuleFile = await resp.json();
    ruleRef.current = rule;
    counterRef.current.setup(rule.rulesCountConfig);

    // Load stage audio clips
    Object.values(audioRefs.current.stages).forEach((s) => s.dispose());
    audioRefs.current.stages = {};
    rule.rulesCountConfig.nameStage.forEach((stageName, idx) => {
      const path = rule.rulesCountConfig.pathAudioStage[idx];
      if (path) {
        const sfx = new SoundEffect(path);
        audioRefs.current.stages[stageName] = sfx;
        void sfx.load();
      }
    });

    setLoadingText("Initializing TensorFlow.js WebGL...");
    await tf.setBackend("webgl");
    await tf.ready();

    if (!detectorRef.current) {
      setLoadingText("Loading MoveNet Pose Detector...");
      detectorRef.current = await poseDetection.createDetector(
        poseDetection.SupportedModels.MoveNet,
        { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING }
      );
    }

    setLoadingText(`Loading ${rule.rulesCountConfig.nameWorkout} classifier...`);
    if (classifierRef.current) {
      classifierRef.current.dispose();
    }
    classifierRef.current = await tf.loadLayersModel(rule.classifierConfig.path);
  }, []);

  const startSession = useCallback(
    async (mode: "webcam" | "video", videoFile?: File) => {
      setErrorText(null);
      setSourceMode(mode);
      stopAllMedia();
      setStage("session");
      setReps(0);
      setConfidence(0);
      setDetectedLabel("—");
      setAdvice([]);
      setNextStageLabel(null);
      setNextStageImg(null);
      setHasStarted(false);
      setIsPaused(true);
      setCountdown(null);
      currClassRef.current = "";

      const mins = parseInt(settings.currDuration.split(" ")[0], 10) || 1;
      setSecondsLeft(mins * 60);

      try {
        await loadModelsAndRule(settings.currWorkout);

        const video = videoRef.current;
        if (!video) return;

        if (mode === "webcam") {
          setLoadingText("Requesting camera access...");
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: "user" },
            audio: false,
          });
          streamRef.current = stream;
          video.src = "";
          video.srcObject = stream;
          await video.play();
        } else if (videoFile) {
          setLoadingText("Loading uploaded video...");
          const url = URL.createObjectURL(videoFile);
          objectUrlRef.current = url;
          video.srcObject = null;
          video.src = url;
          await new Promise<void>((resolve, reject) => {
            video.onloadedmetadata = () => resolve();
            video.onerror = () => reject(new Error("Could not decode the selected video file."));
          });
          setSecondsLeft(Math.max(1, Math.floor(video.duration)));
          await video.play();
          video.pause();
        }

        setLoadingText(null);
        isLoopingRef.current = true;
        runDetectionLoop();
      } catch (err) {
        console.error(err);
        setLoadingText(null);
        setErrorText(
          err instanceof Error
            ? err.message
            : "Could not initialize camera or AI model. Please check camera permissions."
        );
      }
    },
    [loadModelsAndRule, runDetectionLoop, settings.currDuration, settings.currWorkout, stopAllMedia]
  );

  const beginCountdownAndRun = useCallback(() => {
    const mins = parseInt(settings.currDuration.split(" ")[0], 10) || 1;
    const video = videoRef.current;
    const durationSec =
      sourceMode === "video" && video && Number.isFinite(video.duration)
        ? Math.max(1, Math.floor(video.duration))
        : mins * 60;

    setSecondsLeft(durationSec);
    setHasStarted(true);
    setIsPaused(false);
    stopTimer();

    if (sourceMode === "video" && video) {
      isActiveSessionRef.current = true;
      void video.play();
      let remaining = durationSec;
      timerRef.current = setInterval(() => {
        if (!videoRef.current || videoRef.current.paused) return;
        remaining -= 1;
        setSecondsLeft(Math.max(0, remaining));
        if (remaining <= 0) {
          finishSession(true);
        }
      }, 1000);
      return;
    }

    let delay = 3;
    let remaining = durationSec;
    setCountdown(delay);
    if (settingsRef.current?.isAudioEffect) audioRefs.current.three?.play();

    timerRef.current = setInterval(() => {
      if (delay > 0) {
        delay -= 1;
        if (delay === 2 && settingsRef.current?.isAudioEffect) audioRefs.current.two?.play();
        if (delay === 1 && settingsRef.current?.isAudioEffect) audioRefs.current.one?.play();
        if (delay === 0) {
          setCountdown(null);
          isActiveSessionRef.current = true;
          if (settingsRef.current?.isAudioEffect) audioRefs.current.start?.play();
        } else {
          setCountdown(delay);
        }
      } else {
        remaining -= 1;
        setSecondsLeft(Math.max(0, remaining));
        if (remaining <= 0) {
          finishSession(true);
        }
      }
    }, 1000);
  }, [finishSession, settings.currDuration, sourceMode, stopTimer]);

  const handleTogglePause = useCallback(() => {
    if (!hasStarted) {
      beginCountdownAndRun();
      return;
    }

    if (isPaused) {
      setIsPaused(false);
      isActiveSessionRef.current = true;
      if (sourceMode === "video") {
        void videoRef.current?.play();
      }
      stopTimer();
      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            finishSession(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setIsPaused(true);
      isActiveSessionRef.current = false;
      stopTimer();
      if (sourceMode === "video") {
        videoRef.current?.pause();
      }
    }
  }, [beginCountdownAndRun, finishSession, hasStarted, isPaused, sourceMode, stopTimer]);

  const handleRestart = useCallback(() => {
    stopTimer();
    counterRef.current.reset();
    isActiveSessionRef.current = false;
    setReps(0);
    setAdvice([]);
    setNextStageLabel(null);
    setNextStageImg(null);
    setHasStarted(false);
    setIsPaused(true);
    setCountdown(null);
    const mins = parseInt(settings.currDuration.split(" ")[0], 10) || 1;
    setSecondsLeft(
      sourceMode === "video" && videoRef.current && Number.isFinite(videoRef.current.duration)
        ? Math.max(1, Math.floor(videoRef.current.duration))
        : mins * 60
    );
    if (sourceMode === "video" && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [settings.currDuration, sourceMode, stopTimer]);

  const handleUpdateSetting = <K extends keyof WorkoutSettings>(
    key: K,
    value: WorkoutSettings[K]
  ) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      saveWorkoutSettings(next);
      return next;
    });
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
    } else {
      void document.exitFullscreen().catch(() => {});
    }
  };

  const handleToggleRecordKeypoints = () => {
    if (isRecording) {
      isRecordingRef.current = false;
      setIsRecording(false);
      if (recordedRowsRef.current.length > 0) {
        downloadKeypointsCSV(recordedRowsRef.current);
        recordedRowsRef.current = [];
      }
    } else {
      recordedRowsRef.current = [];
      isRecordingRef.current = true;
      setIsRecording(true);
    }
  };

  const bestScores = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    catalog.nameWorkout.forEach((w) => {
      map[w] = {};
      catalog.duration.forEach((d) => {
        map[w][d] = 0;
      });
    });
    scores.forEach((entry) => {
      if (!map[entry.nameWorkout]) map[entry.nameWorkout] = {};
      const curr = map[entry.nameWorkout][entry.duration] ?? 0;
      if (entry.repetition > curr) {
        map[entry.nameWorkout][entry.duration] = entry.repetition;
      }
    });
    return map;
  }, [catalog.duration, catalog.nameWorkout, scores]);

  const workoutDisplayName =
    catalog.nameWorkout[catalog.slugWorkout.indexOf(settings.currWorkout)] ?? "Push Up";

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border border-border rounded-lg p-5 bg-card/80 backdrop-blur-sm">
        <div>
          <p className="font-mono text-xs text-primary tracking-wider mb-1">
            MODULE.01 // MOVENET + TFJS CLASSIFIER
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            AI Workout <span className="text-primary">Tracker</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time Push-Up & Squat rep counter with angle detection, audio cues & form advice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleUpdateSetting("isAudioEffect", !settings.isAudioEffect)}
            className="border-border hover:border-primary/50"
          >
            {settings.isAudioEffect ? (
              <Volume2Icon className="w-4 h-4 mr-1.5 text-primary" />
            ) : (
              <VolumeXIcon className="w-4 h-4 mr-1.5 text-muted-foreground" />
            )}
            Audio
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowScores(true)}
            className="border-border hover:border-primary/50"
          >
            <TrophyIcon className="w-4 h-4 mr-1.5 text-primary" />
            Scores
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSettings(true)}
            className="border-border hover:border-primary/50"
          >
            <SettingsIcon className="w-4 h-4 mr-1.5 text-primary" />
            Settings
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHelp(true)}
            className="border-border hover:border-primary/50"
          >
            <HelpCircleIcon className="w-4 h-4 mr-1.5 text-primary" />
            Guide
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleFullscreen}
            className="border-border hover:border-primary/50"
            aria-label="Toggle Fullscreen"
          >
            <Maximize2Icon className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* SETUP VIEW */}
      {stage === "setup" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 relative bg-card/90 border-border">
            <CornerElements />
            <CardHeader>
              <CardTitle className="font-mono text-lg text-primary">
                Configure Your Session
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* EXERCISE PICKER */}
              <div className="space-y-2.5">
                <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  1. Choose Exercise
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {catalog.nameWorkout.map((name, idx) => {
                    const slug = catalog.slugWorkout[idx];
                    const selected = settings.currWorkout === slug;
                    return (
                      <button
                        key={slug}
                        type="button"
                        onClick={() => handleUpdateSetting("currWorkout", slug)}
                        className={`p-4 rounded-lg border text-left transition-all ${
                          selected
                            ? "border-primary bg-primary/15 text-primary shadow-[0_0_20px_rgba(24,206,242,0.15)]"
                            : "border-border bg-background/60 hover:border-primary/40"
                        }`}
                      >
                        <ActivityIcon className="w-5 h-5 mb-2" />
                        <div className="font-semibold text-base text-foreground">{name}</div>
                        <div className="text-xs font-mono text-muted-foreground mt-0.5">
                          AI Angle + TFJS Classifier
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* DURATION PICKER */}
              <div className="space-y-2.5">
                <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  2. Choose Duration
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {catalog.duration.map((dur) => {
                    const selected = settings.currDuration === dur;
                    return (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => handleUpdateSetting("currDuration", dur)}
                        className={`py-3 px-3 rounded-lg border font-mono text-sm transition-all ${
                          selected
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border bg-background/60 text-muted-foreground hover:border-primary/40"
                        }`}
                      >
                        {dur}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* START BUTTONS */}
              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <Button
                  size="lg"
                  onClick={() => void startSession("webcam")}
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-mono"
                >
                  <CameraIcon className="w-5 h-5 mr-2" />
                  Start with Webcam
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 border-primary/50 text-primary hover:bg-primary/10 font-mono"
                >
                  <UploadIcon className="w-5 h-5 mr-2" />
                  Analyze Video File
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void startSession("video", file);
                    }
                    e.target.value = "";
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5 bg-card/90 border-border flex flex-col justify-between">
            <CardHeader>
              <CardTitle className="font-mono text-base">How It Works</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center p-4 bg-background/50 rounded-lg border border-border">
                <img
                  src="/workout-assets/img/undraw_pilates_gpdb.svg"
                  alt="AI Workout Illustration"
                  className="h-44 object-contain"
                />
              </div>
              <ol className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <span className="text-primary font-mono mr-2">01</span>
                  Position your full body clearly inside the camera frame (side angle works best).
                </li>
                <li>
                  <span className="text-primary font-mono mr-2">02</span>
                  Press <strong className="text-foreground">Start Timer</strong> for a 3-second countdown.
                </li>
                <li>
                  <span className="text-primary font-mono mr-2">03</span>
                  Follow the live angle overlays and audio cues to count every clean rep automatically.
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>
      )}

      {/* LIVE SESSION VIEW */}
      {stage === "session" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-9 space-y-4">
            <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-primary/30 bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-contain"
                style={{
                  transform:
                    sourceMode === "webcam" && settings.isFlipCamera ? "scaleX(-1)" : undefined,
                }}
              />
              <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />

              {/* LOADING OVERLAY */}
              {loadingText && (
                <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20">
                  <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  <p className="font-mono text-sm text-primary">{loadingText}</p>
                </div>
              )}

              {/* ERROR OVERLAY */}
              {errorText && (
                <div className="absolute inset-0 bg-background/95 flex flex-col items-center justify-center gap-4 p-6 text-center z-20">
                  <p className="text-destructive font-mono text-sm max-w-md">{errorText}</p>
                  <Button
                    onClick={() => {
                      stopAllMedia();
                      setStage("setup");
                      setErrorText(null);
                    }}
                    className="bg-primary text-primary-foreground font-mono"
                  >
                    Back to Setup
                  </Button>
                </div>
              )}

              {/* COUNTDOWN OVERLAY */}
              {countdown !== null && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <div className="w-28 h-28 rounded-full bg-background/80 border-2 border-primary flex items-center justify-center text-6xl font-bold font-mono text-primary shadow-[0_0_40px_rgba(24,206,242,0.5)]">
                    {countdown}
                  </div>
                </div>
              )}

              {/* TOP HUD OVERLAY */}
              <div className="absolute top-3 left-3 right-3 flex items-start justify-between pointer-events-none z-10">
                <div className="flex items-center gap-2 bg-background/80 backdrop-blur-sm border border-border rounded-lg px-3 py-1.5 font-mono text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPaused ? "bg-yellow-400" : "bg-green-500 animate-pulse"
                    }`}
                  />
                  <span className="text-foreground">
                    {workoutDisplayName} — {settings.currDuration}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {settings.isDeveloperMode && (
                    <div className="bg-background/80 backdrop-blur-sm border border-primary/40 rounded-lg px-2.5 py-1 font-mono text-xs text-primary">
                      FPS: {fps}
                    </div>
                  )}
                  <div className="bg-background/80 backdrop-blur-sm border border-border rounded-lg px-3 py-1 font-mono text-sm text-primary font-bold">
                    {formatClock(secondsLeft)}
                  </div>
                </div>
              </div>

              {/* DIRECTION SIGN */}
              {settings.isDirectionSign && nextStageLabel && (
                <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-background/85 backdrop-blur-sm border border-primary/40 rounded-lg px-3 py-2 pointer-events-none z-10">
                  {nextStageImg && (
                    <img
                      src={nextStageImg}
                      alt={nextStageLabel}
                      className="w-9 h-9 animate-bounce"
                    />
                  )}
                  <div className="font-mono">
                    <div className="text-[10px] text-muted-foreground">NEXT</div>
                    <div className="text-sm font-bold text-primary uppercase">
                      {nextStageLabel}
                    </div>
                  </div>
                </div>
              )}

              {/* REP COUNTER BADGE */}
              <div className="absolute bottom-3 right-3 bg-background/85 backdrop-blur-sm border border-primary/50 rounded-xl px-5 py-2 text-center pointer-events-none z-10">
                <div className="text-[10px] font-mono text-muted-foreground uppercase">REPS</div>
                <div className="text-4xl font-bold font-mono text-primary leading-none">{reps}</div>
              </div>
            </div>

            {/* CONTROLS BAR */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-card/90 border border-border rounded-lg p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={handleTogglePause}
                  disabled={Boolean(loadingText) || Boolean(errorText)}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-mono"
                >
                  {!hasStarted ? (
                    <>
                      <PlayIcon className="w-4 h-4 mr-2" />
                      Start Timer
                    </>
                  ) : isPaused ? (
                    <>
                      <PlayIcon className="w-4 h-4 mr-2" />
                      Resume
                    </>
                  ) : (
                    <>
                      <PauseIcon className="w-4 h-4 mr-2" />
                      Pause
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={handleRestart}
                  className="border-border hover:border-primary/50 font-mono"
                >
                  <RotateCcwIcon className="w-4 h-4 mr-2" />
                  Restart
                </Button>

                <Button
                  variant="outline"
                  onClick={() => finishSession(false)}
                  className="border-primary/40 text-primary hover:bg-primary/10 font-mono"
                >
                  <SquareIcon className="w-4 h-4 mr-2" />
                  Finish & Save
                </Button>
              </div>

              <div className="flex items-center gap-2">
                {settings.isDeveloperMode && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleToggleRecordKeypoints}
                    className={`font-mono ${
                      isRecording
                        ? "border-destructive text-destructive"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full mr-2 ${
                        isRecording ? "bg-destructive animate-ping" : "bg-muted-foreground"
                      }`}
                    />
                    {isRecording ? "Stop & Export CSV" : "Record Keypoints"}
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    stopAllMedia();
                    setStage("setup");
                  }}
                  className="text-muted-foreground hover:text-foreground font-mono"
                >
                  Exit
                </Button>
              </div>
            </div>
          </div>

          {/* RIGHT SIDE TELEMETRY */}
          <div className="lg:col-span-3 space-y-4">
            <Card className="bg-card/90 border-border">
              <CardHeader className="pb-2">
                <CardTitle className="font-mono text-xs text-primary uppercase">
                  Pose Detection Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5">
                    <span className="text-muted-foreground">CLASS</span>
                    <span className="text-foreground font-bold">{detectedLabel}</span>
                  </div>
                  <div className="flex justify-between text-xs font-mono mb-1.5">
                    <span className="text-muted-foreground">CONFIDENCE</span>
                    <span className="text-primary">{confidence}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-background rounded-full overflow-hidden border border-border">
                    <div
                      className="h-full bg-gradient-to-r from-secondary to-primary transition-all duration-150"
                      style={{ width: `${confidence}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center font-mono">
                  <div className="border border-border rounded p-2 bg-background/60">
                    <div className="text-[10px] text-muted-foreground">REPS</div>
                    <div className="text-xl font-bold text-primary">{reps}</div>
                  </div>
                  <div className="border border-border rounded p-2 bg-background/60">
                    <div className="text-[10px] text-muted-foreground">BEST</div>
                    <div className="text-xl font-bold text-foreground">
                      {bestScores[workoutDisplayName]?.[settings.currDuration] ?? 0}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card/90 border-border">
              <CardHeader className="pb-2">
                <CardTitle className="font-mono text-xs text-primary uppercase">
                  Live Form Advice
                </CardTitle>
              </CardHeader>
              <CardContent>
                {advice.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {isPaused
                      ? "Press Start Timer and perform your exercise to see real-time angle coaching."
                      : "Great posture! Keep moving through full range of motion."}
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs text-foreground/90">
                    {advice.map((tip, i) => (
                      <li
                        key={i}
                        className="p-2 rounded border border-border bg-background/60 leading-snug"
                      >
                        <span className="text-primary font-mono mr-1.5">{i + 1}.</span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* RESULT VIEW */}
      {stage === "result" && lastResult && (
        <Card className="max-w-lg mx-auto relative bg-card/90 border-primary/40 text-center p-6">
          <CornerElements />
          <CardHeader className="items-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-primary/15 border border-primary/40 flex items-center justify-center">
              <CheckCircle2Icon className="w-9 h-9 text-primary" />
            </div>
            <CardTitle className="text-2xl font-mono">Session Complete!</CardTitle>
            <p className="text-sm text-muted-foreground">
              {lastResult.workout} • {lastResult.duration}
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="py-4 rounded-xl border border-border bg-background/60">
              <div className="text-xs font-mono text-muted-foreground uppercase">
                Total Reps Logged
              </div>
              <div className="text-6xl font-bold font-mono text-primary mt-1">
                {lastResult.reps}
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => void startSession(sourceMode)}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-mono"
              >
                <RotateCcwIcon className="w-4 h-4 mr-2" />
                Do Another Set
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  stopAllMedia();
                  setStage("setup");
                }}
                className="border-border hover:border-primary/50 font-mono"
              >
                Change Workout
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-card border-primary/30 relative">
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="w-5 h-5" />
            </button>
            <CardHeader>
              <CardTitle className="font-mono text-primary">Tracker Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {[
                { key: "isAudioEffect", label: "Voice & Rep Audio Effects" },
                { key: "isFlipCamera", label: "Mirror Front Camera" },
                { key: "isDirectionSign", label: "Show Up/Down Direction Sign" },
                { key: "isDeveloperMode", label: "Developer Mode (FPS & CSV Recorder)" },
              ].map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/50 cursor-pointer"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key as keyof WorkoutSettings])}
                    onChange={(e) =>
                      handleUpdateSetting(key as keyof WorkoutSettings, e.target.checked)
                    }
                    className="w-4 h-4 accent-[#18cef2]"
                  />
                </label>
              ))}
              <Button
                onClick={() => setShowSettings(false)}
                className="w-full bg-primary text-primary-foreground font-mono"
              >
                Done
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* SCORES MODAL */}
      {showScores && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-lg bg-card border-primary/30 relative max-h-[85vh] overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => setShowScores(false)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="w-5 h-5" />
            </button>
            <CardHeader>
              <CardTitle className="font-mono text-primary flex items-center gap-2">
                <TrophyIcon className="w-5 h-5" />
                Workout Scores
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-y-auto">
              <Tabs defaultValue="journey" className="w-full">
                <TabsList className="w-full grid grid-cols-2 mb-4">
                  <TabsTrigger value="journey">Journey History</TabsTrigger>
                  <TabsTrigger value="best">Best Records</TabsTrigger>
                </TabsList>

                <TabsContent value="journey" className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {scores.length === 0 ? (
                    <div className="text-center py-6 space-y-3">
                      <img
                        src="/workout-assets/img/undraw_void_-3-ggu.svg"
                        alt="Empty history"
                        className="h-28 mx-auto opacity-80"
                      />
                      <p className="text-sm text-muted-foreground">
                        No sessions recorded yet. Complete your first set!
                      </p>
                    </div>
                  ) : (
                    scores.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/60"
                      >
                        <div>
                          <div className="font-semibold text-sm">
                            {entry.nameWorkout}{" "}
                            <span className="text-xs font-mono text-muted-foreground ml-1">
                              ({entry.duration})
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground">{entry.date}</div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="text-xl font-bold text-primary leading-none">
                            {entry.repetition}
                          </div>
                          <div className="text-[10px] text-muted-foreground">REPS</div>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="best" className="space-y-4">
                  {Object.entries(bestScores).map(([wName, durations]) => (
                    <div key={wName} className="space-y-2">
                      <h4 className="font-mono text-xs text-primary uppercase border-b border-border pb-1">
                        {wName}
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {Object.entries(durations).map(([dur, best]) => (
                          <div
                            key={dur}
                            className="border border-border rounded-lg p-2.5 text-center bg-background/60"
                          >
                            <div className="text-[10px] font-mono text-muted-foreground">{dur}</div>
                            <div className="text-lg font-bold font-mono text-foreground">
                              {best} <span className="text-[10px] text-primary">reps</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      )}

      {/* HELP MODAL */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-lg bg-card border-primary/30 relative">
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="w-5 h-5" />
            </button>
            <CardHeader>
              <CardTitle className="font-mono text-primary">How to Use Workout AI</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <img
                src="/workout-assets/img/how-it-work-ai-workout.png"
                alt="How AI workout works"
                className="w-full rounded-lg border border-border object-cover"
              />
              <ul className="space-y-2 list-disc list-inside">
                <li>Place your camera 2–3 meters away so your full body is visible.</li>
                <li>Side-profile framing gives the sharpest Push-Up and Squat angle detection.</li>
                <li>Wait for the cyan skeleton and angle arcs to lock on before counting starts.</li>
                <li>All AI inference runs locally in your browser—video is never uploaded.</li>
              </ul>
              <Button
                onClick={() => setShowHelp(false)}
                className="w-full bg-primary text-primary-foreground font-mono"
              >
                Got It
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
