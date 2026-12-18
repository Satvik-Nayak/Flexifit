const yogaPoses = {
  Tree: [6, "Keep your whole body in frame, including your feet."],
  Chair: [0, "Leave enough room around your arms and legs."],
  Cobra: [1, "Place the camera low enough to see your full outline."],
  Warrior: [7, "Step back so the camera can see both feet."],
  "Downward Dog": [2, "Position the camera to one side of your mat."],
  Triangle: [5, "Make sure the camera can see both arms and feet."],
};
const workouts = {
  Squat: { joints: [[11, 13, 15], [12, 14, 16]], down: 125, up: 158 },
  "Push-up": { joints: [[5, 7, 9], [6, 8, 10]], down: 100, up: 155 },
};
const mode = new URLSearchParams(location.search).get("mode") === "workout" ? "workout" : "yoga";
const isYoga = mode === "yoga";
const byId = (id) => document.getElementById(id);
const exercise = byId("exercise");
const start = byId("start");
const stop = byId("stop");
const status = byId("status");
const metric = byId("metric");
const video = document.querySelector("video");
const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const connections = [[5, 6], [5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16]];
let activeSession;
let libraries;

document.querySelector('[data-mode="' + mode + '"]').setAttribute("aria-current", "page");
byId("mode-title").textContent = isYoga ? "Yoga pose tracker" : "Workout rep counter";
byId("description").textContent = isYoga ? "Choose a pose and see how long the camera detects it." : "Count squats or push-ups using your camera.";
byId("exercise-label").textContent = isYoga ? "Pose" : "Exercise";
byId("metric-label").textContent = isYoga ? "Pose hold" : "Reps";
status.textContent = "Start the camera when you're ready.";
for (const name of Object.keys(isYoga ? yogaPoses : workouts)) exercise.add(new Option(name, name));
function updateExercise() {
  byId("cue").textContent = isYoga ? yogaPoses[exercise.value][1] : "Set the camera to your side so your relevant joints stay in view.";
  metric.textContent = isYoga ? "0s" : "0";
}
exercise.addEventListener("change", updateExercise);
updateExercise();

function loadScript(url, name) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error(name + " could not load."));
    document.head.append(script);
  });
}

function loadLibraries() {
  libraries ??= (async () => {
    if (!window.tf) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js", "TensorFlow");
    if (!window.poseDetection) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js", "Pose detector");
    await window.tf.ready();
  })().catch((error) => {
    libraries = undefined;
    throw error;
  });
  return libraries;
}

function draw(points, match) {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = match ? "#c5f871" : "#f0f1eb";
  context.lineWidth = 3;
  context.beginPath();
  for (const [first, second] of connections) {
    const a = points[first], b = points[second];
    if (a.score < .35 || b.score < .35) continue;
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
  }
  context.stroke();
}

function matchesYoga(points, classifier, name) {
  if (points.filter((point) => point.score >= .4).length < 13) return false;
  const [yogaClass] = yogaPoses[name];
  const x = (points[11].x + points[12].x) / 2;
  const y = (points[11].y + points[12].y) / 2;
  const scaled = points.map((point) => [point.x - x, point.y - y]);
  const shoulderX = (points[5].x + points[6].x) / 2;
  const shoulderY = (points[5].y + points[6].y) / 2;
  const size = Math.max(
    2.5 * Math.hypot(shoulderX - x, shoulderY - y),
    Math.hypot(...scaled.map(([px]) => px)),
    Math.hypot(...scaled.map(([, py]) => py)),
  );
  if (!Number.isFinite(size) || size <= 0) return false;
  const features = scaled.flatMap(([px, py]) => [px / size, py / size]);
  return window.tf.tidy(() => classifier.predict(window.tf.tensor2d([features])).dataSync()[yogaClass] > .97);
}

function jointAngle(a, center, b) {
  const left = [a.x - center.x, a.y - center.y];
  const right = [b.x - center.x, b.y - center.y];
  const product = Math.hypot(...left) * Math.hypot(...right);
  if (!product) return NaN;
  const ratio = (left[0] * right[0] + left[1] * right[1]) / product;
  return Math.acos(Math.max(-1, Math.min(1, ratio))) * 180 / Math.PI;
}

function updateWorkout(points, session) {
  const { joints, up, down } = workouts[session.name];
  const candidates = joints.map((indexes) => indexes.map((index) => points[index]));
  const confidence = (list) => Math.min(...list.map((point) => point.score));
  const chosen = confidence(candidates[0]) >= confidence(candidates[1]) ? candidates[0] : candidates[1];
  if (confidence(chosen) < .45) {
    status.textContent = "Bring your joints into view.";
    session.lowered = false;
    return false;
  }
  const angle = jointAngle(...chosen);
  if (angle <= down) session.lowered = true;
  if (session.lowered && angle >= up) {
    session.reps++;
    session.lowered = false;
    metric.textContent = String(session.reps);
  }
  status.textContent = session.lowered ? "Lower position detected" : "Tracking movement";
  return true;
}

function disposeModels(session) {
  session.detector?.dispose();
  session.classifier?.dispose();
  session.detector = session.classifier = undefined;
}

function endSession(message = "Camera is off.") {
  const session = activeSession;
  activeSession = undefined;
  if (session) {
    session.stream?.getTracks().forEach((track) => track.stop());
    clearTimeout(session.timer);
    if (!session.running && !session.starting) disposeModels(session);
  }
  video.srcObject = null;
  video.hidden = canvas.hidden = true;
  byId("placeholder").hidden = false;
  start.disabled = exercise.disabled = false;
  stop.disabled = true;
  status.textContent = message;
}

async function detect(session) {
  session.running = true;
  try {
    const [pose] = await session.detector.estimatePoses(video);
    if (activeSession !== session) return;
    if (!pose) {
      session.since = 0;
      session.lowered = false;
      if (isYoga) metric.textContent = "0s";
      context.clearRect(0, 0, canvas.width, canvas.height);
      status.textContent = "Step into view so the camera can see you.";
    } else if (isYoga) {
      const match = matchesYoga(pose.keypoints, session.classifier, session.name);
      const now = performance.now();
      session.since = match ? session.since || now : 0;
      metric.textContent = (match ? Math.floor((now - session.since) / 1000) : 0) + "s";
      status.textContent = match ? "Pose detected" : "Looking for " + session.name + " pose";
      draw(pose.keypoints, match);
    } else {
      draw(pose.keypoints, updateWorkout(pose.keypoints, session));
    }
    session.timer = setTimeout(() => detect(session), 120);
  } catch {
    if (activeSession === session) endSession("Tracking stopped. Check your camera and try again.");
  } finally {
    session.running = false;
    if (activeSession !== session) disposeModels(session);
  }
}

start.addEventListener("click", async () => {
  const session = { name: exercise.value, reps: 0, since: 0, lowered: false, starting: true };
  activeSession = session;
  updateExercise();
  start.disabled = exercise.disabled = true;
  stop.disabled = false;
  status.textContent = "Waiting for camera permission…";
  let ready = false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    if (activeSession !== session) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    session.stream = stream;
    video.srcObject = stream;
    await video.play();
    if (activeSession !== session) return;
    video.hidden = false;
    byId("placeholder").hidden = true;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    status.textContent = "Loading the pose model…";
    await loadLibraries();
    if (activeSession !== session) return;
    const api = window.poseDetection;
    session.detector = await api.createDetector(api.SupportedModels.MoveNet, {
      modelType: api.movenet.modelType.SINGLEPOSE_THUNDER,
    });
    if (activeSession !== session) return;
    if (isYoga) session.classifier = await window.tf.loadLayersModel("./models/yoga/model.json");
    if (activeSession !== session) return;
    canvas.hidden = false;
    ready = true;
    void detect(session);
  } catch (error) {
    if (activeSession === session) {
      endSession(error.name === "NotAllowedError" ? "Camera access was denied. Allow it in your browser settings and try again." : "The camera or pose model could not start. Check your camera and connection.");
    }
  } finally {
    session.starting = false;
    if (!ready && activeSession !== session) disposeModels(session);
  }
});
stop.addEventListener("click", () => endSession());
window.addEventListener("pagehide", () => endSession());
