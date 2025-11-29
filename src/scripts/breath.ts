// State Variables
let tracking: boolean = false;
let startTime: number;
let taps: number[] = []; // Store all tap timestamps
let intervals: number[] = []; // Store last Z intervals for consistency check
let allIntervals: number[] = []; // Store ALL intervals for variance calculation

const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;

const Z = 4; // Set Size
const ThC = 13; // Consistency Threshold in Percent
const MAX_TIME = 30; // Maximum measurement time in seconds

//DOM Elements
const breathCountEl = document.getElementById("breathCount")!;
const bpmEl = document.getElementById("bpm")!;
const timerValueEl = document.getElementById("timerValue")!;
const bpmCardEl = document.getElementById("bpmCard")!;
const bpmInfoEl = document.getElementById("bpmInfo")!;
const tapButtonEl = document.getElementById("tapButton")!;
const resetButtonEl = document.getElementById("resetButton")!;
const lungAnimationEl = document.getElementById("animation")!;
const animationTextEl = document.getElementById("animationText")!;
const resultContainerEl = document.getElementById("resultContainer")!;
const progressBarEl = document.getElementById("progressBar")!;
const qualityIndicatorEl = document.getElementById("qualityIndicator")!;
const checkIconEl = document.getElementById("checkIcon")!;
const warningIconEl = document.getElementById("warningIcon")!;
const qualityTooltipEl = document.getElementById("qualityTooltip")!;
const qualityTextEl = document.getElementById("qualityText")!;

// Show tap button only on touch devices
if (isTouch) {
  tapButtonEl.classList.remove("hidden");
} else {
  tapButtonEl.classList.add("hidden");
}

// FUNCTIONS

// Calculate median of an array of numbers
function median(arr: number[]) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// Calculate mean of an array of numbers
function mean(arr: number[]) {
  const sum = arr.reduce((a, b) => a + b, 0);
  return sum / arr.length;
}

// Calculate Coefficient of Variation
function calculateCV(arr: number[]): number {
  const m = mean(arr);
  const variance = arr.reduce((sum, val) => sum + Math.pow(val - m, 2), 0) / arr.length;
  const stdDev = Math.sqrt(variance);
  return (stdDev / m) * 100;
}

// Get current breath count (number of taps)
function getBreathCount(): number {
  return taps.length;
}

// Get elapsed time in seconds
function getElapsedTime(): number {
  if (!tracking || taps.length === 0) return 0;
  return (performance.now() - taps[0]) / 1000;
}

// Update progress bar (visible on small screens when timer card is hidden)
function updateProgressBar() {
  const elapsedTime = getElapsedTime();
  const progress = Math.min((elapsedTime / MAX_TIME) * 100, 100);
  progressBarEl.style.width = `${progress}%`;
}

// Update all UI elements based on current state
function updateUI() {
  breathCountEl.textContent = getBreathCount().toString();
  timerValueEl.textContent = getElapsedTime().toFixed(1);
  updateProgressBar();
}

// Calculate BPM from current state
function calculateBPM(): { bpm: number; method: "median" | "time" } | null {
  const breathCount = getBreathCount();
  const elapsedTime = getElapsedTime();

  // Need at least 2 breaths to calculate
  if (breathCount < 2) return null;

  // Method 1: Check consistency of last Z intervals
  if (intervals.length === Z) {
    const med = median(intervals);

    console.log(`Median of last ${Z} intervals: ${med} ms`);

    // Use the existing function instead of duplicating logic
    if (!isLastSetInconsistent()) {
      console.log(`Consistent BPM detected via median method`);
      return { bpm: 60 / (med / 1000), method: "median" };
    }
  }

  // Method 2: Fallback after 30 seconds - use total breaths over total time
  if (elapsedTime >= MAX_TIME) {
    const bpm = (breathCount / elapsedTime) * 60;
    console.log(`${MAX_TIME} seconds elapsed. Breaths: ${breathCount}, Time: ${elapsedTime.toFixed(2)}s`);
    console.log(`Calculated BPM via time method: ${bpm.toFixed(2)}`);
    return { bpm, method: "time" };
  }

  return null;
}

// Check if last Z intervals were inconsistent
function isLastSetInconsistent(): boolean {
  if (intervals.length < Z) return false;

  const med = median(intervals);
  const maxDeviation = Math.max(...intervals.map((i) => (Math.abs(i - med) / med) * 100));

  return maxDeviation > ThC;
}

// Handle Tap
function onTap() {
  const now = performance.now();
  taps.push(now);

  // Calculate interval if we have a previous tap
  if (taps.length > 1) {
    const interval = now - taps[taps.length - 2];

    intervals.push(interval);
    allIntervals.push(interval);

    // Keep only the last Z intervals
    if (intervals.length > Z) {
      intervals.shift();
    }

    console.log(`Breath #${taps.length}, Interval: ${interval.toFixed(0)} ms`);
  }

  updateUI();

  // Try to calculate BPM
  const result = calculateBPM();

  if (result !== null) {
    showResult(result.bpm, result.method);
    return;
  }

  // Update feedback text based on consistency
  if (isLastSetInconsistent()) {
    animationTextEl.innerText = "Mehr Atemzüge benötigt - Variabilität zu hoch";
  } else {
    animationTextEl.innerText = "Mehr Atemzüge benötigt";
  }
}

// Show result and stop tracking
function showResult(bpm: number, method: "median" | "time") {
  console.log(`Final BPM: ${bpm.toFixed(2)}`);
  bpmEl.textContent = Math.round(bpm).toString();

  // Show quality indicator for time method
  if (method === "time" && allIntervals.length > 1) {
    const cv = calculateCV(allIntervals);
    console.log(`Coefficient of Variation: ${cv.toFixed(1)}%`);
    console.log(`Total intervals used: ${allIntervals.length}`);

    qualityIndicatorEl.classList.remove("hidden");

    if (cv < 10) {
      // Green check for excellent quality
      checkIconEl.classList.remove("hidden");
      warningIconEl.classList.add("hidden");
      qualityTextEl.textContent = `Messqualität mit einem Variationskoeffizient von ${cv.toFixed(0)}% sehr gut`;
    } else if (cv < 20) {
      // Orange warning for moderate quality
      checkIconEl.classList.add("hidden");
      warningIconEl.classList.remove("hidden");
      warningIconEl.classList.remove("text-red-500");
      warningIconEl.classList.add("text-orange-500");
      qualityTextEl.textContent = `Messqualität mit einem Variationskoeffizient von ${cv.toFixed(0)}% mässig`;
    } else {
      // Red warning for poor quality
      checkIconEl.classList.add("hidden");
      warningIconEl.classList.remove("hidden");
      warningIconEl.classList.remove("text-orange-500");
      warningIconEl.classList.add("text-red-500");
      qualityTextEl.textContent = `Messqualität mit einem Variationskoeffizient von ${cv.toFixed(0)}% schlecht`;
    }
  } else {
    // Median method - hide quality indicator
    qualityIndicatorEl.classList.add("hidden");
  }

  stopTimer();
  bpmCardEl.classList.remove("hidden");
  lungAnimationEl.classList.add("hidden");

  // Hide tap button, show reset button
  tapButtonEl.classList.add("hidden");
  resetButtonEl.classList.remove("hidden");

  animationTextEl.innerText = "Mehr Atemzüge benötigt";
}

// TIMER FUNCTIONS
function updateTimer() {
  if (!tracking) return;
  updateUI();

  // Check if 30 seconds have elapsed
  if (getElapsedTime() >= MAX_TIME && getBreathCount() >= 2) {
    const result = calculateBPM();
    if (result !== null) {
      showResult(result.bpm, result.method);
      return;
    }
  }

  // Schedule next frame as long as we're tracking
  if (tracking) {
    requestAnimationFrame(updateTimer);
  }
}

function startTimer() {
  tracking = true;
  requestAnimationFrame(updateTimer);
}

function stopTimer() {
  tracking = false;
}

function reset() {
  stopTimer();

  taps = [];
  intervals = [];
  allIntervals = [];

  updateUI();
  tapButtonEl.textContent = "Start";
  bpmEl.textContent = "0";
  timerValueEl.textContent = "0.0";
  bpmCardEl.classList.add("hidden");
  resultContainerEl.classList.add("invisible");
  lungAnimationEl.classList.add("hidden");
  animationTextEl.innerText = "Mehr Atemzüge benötigt";
  qualityIndicatorEl.classList.add("hidden");
  qualityTooltipEl.classList.add("hidden");
  tooltipVisible = false;

  // Reset progress bar
  progressBarEl.style.width = "0%";

  // Show tap button, hide reset button
  if (isTouch) {
    tapButtonEl.classList.remove("hidden");
  }
  resetButtonEl.classList.add("hidden");
}

// Handle Taps, Timer and UI Updates
function handleTapEvent() {
  // Wenn Ergebnis angezeigt wird, ignoriere Taps
  if (!tracking && getBreathCount() > 0) {
    // Optional: visuelles Feedback dass Reset nötig ist
    bpmCardEl.classList.add("animate-bounce");
    setTimeout(() => bpmCardEl.classList.remove("animate-bounce"), 500);
    return;
  }

  // Start measurement
  if (!tracking) {
    reset(); // Ensure clean state
    tracking = true;

    onTap();

    tapButtonEl.textContent = "Tap";
    resultContainerEl.classList.remove("invisible");
    bpmCardEl.classList.add("hidden");
    lungAnimationEl.classList.remove("hidden");

    startTimer();
    return;
  }

  // Record breath
  onTap();
}

// KEY LISTENER - Main Function
document.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    handleTapEvent();
  }

  // Reset
  if (event.code === "Escape") {
    event.preventDefault();
    reset();
  }
});

// BUTTON LISTENERS
tapButtonEl.addEventListener("pointerdown", handleTapEvent);
resetButtonEl.addEventListener("pointerdown", reset);

// Quality Indicator Toggle for Touch Devices
let tooltipVisible = false;

qualityIndicatorEl.addEventListener("click", (event) => {
  event.stopPropagation();
  tooltipVisible = !tooltipVisible;

  if (tooltipVisible) {
    qualityTooltipEl.classList.remove("hidden");
  } else {
    qualityTooltipEl.classList.add("hidden");
  }
});

// Close tooltip when clicking anywhere else
document.addEventListener("click", () => {
  if (tooltipVisible) {
    tooltipVisible = false;
    qualityTooltipEl.classList.add("hidden");
  }
});

// Hover for desktop (non-touch devices)
if (!isTouch) {
  qualityIndicatorEl.addEventListener("mouseenter", () => {
    qualityTooltipEl.classList.remove("hidden");
  });

  qualityIndicatorEl.addEventListener("mouseleave", () => {
    qualityTooltipEl.classList.add("hidden");
  });
}
