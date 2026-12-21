const countElement = document.querySelector("#heart-count");
const button = document.querySelector("#send-heart");
const connectionLabel = document.querySelector("#connection-label");
const progressTrack = document.querySelector("#heart-progress");
const progressFill = document.querySelector("#progress-fill");
const progressMarker = document.querySelector(".progress-heart");
const progressCaption = document.querySelector("#progress-caption");
const message = document.querySelector("#save-message");
const heartLayer = document.querySelector("#heart-layer");
const togetherDaysElement = document.querySelector("#together-days");
const daysLabelElement = document.querySelector("#days-label");
const soundToggle = document.querySelector("#sound-toggle");
const sceneUnlock = document.querySelector("#scene-unlock");
const counterNote = document.querySelector("#counter-note");
const cutscene = document.querySelector("#cutscene");
const closeSceneButton = document.querySelector("#close-scene");
const replaySceneButton = document.querySelector("#replay-scene");
const sceneAgainButton = document.querySelector("#scene-again");
const cutsceneBackdrop = document.querySelector("#cutscene-backdrop");

let count = 0;
let messageTimer;
let audioContext;
let soundEnabled = true;
let localMode = false;
const localCountKey = "eva-heart-postcard-count";

try {
  soundEnabled = localStorage.getItem("eva-postcard-sound") !== "off";
} catch {
  // Sound still works with the default preference if storage is unavailable.
}

function reflectSoundSetting() {
  soundToggle.setAttribute("aria-pressed", String(!soundEnabled));
  soundToggle.setAttribute("aria-label", soundEnabled ? "Выключить тихий звук" : "Включить тихий звук");
  soundToggle.title = soundEnabled ? "Тихий звук включён" : "Тихий звук выключен";
}

reflectSoundSetting();

function renderCount(nextCount, { animate = false, allowDecrease = false } = {}) {
  if (!Number.isSafeInteger(nextCount) || nextCount < 0) return;
  if (!allowDecrease && nextCount < count) return;

  const previousCount = count;
  const changed = nextCount !== count;
  count = nextCount;
  countElement.textContent = new Intl.NumberFormat("ru-RU").format(count);
  countElement.classList.remove("count-pop");
  if (animate && changed) {
    requestAnimationFrame(() => countElement.classList.add("count-pop"));
    window.setTimeout(() => countElement.classList.remove("count-pop"), 500);
  }

  const progress = count % 7;
  const filled = count > 0 && progress === 0 ? 7 : progress;
  progressFill.style.width = `${(filled / 7) * 100}%`;
  progressMarker.style.left = `${(filled / 7) * 100}%`;
  progressTrack.setAttribute("aria-label", `Сердечки в этом круге: ${filled} из 7`);
  if (count < 7) {
    const remaining = 7 - count;
    progressCaption.textContent = `Ещё ${remaining} ${heartWord(remaining)} — и начнётся новый круг`;
  } else {
    const remaining = 7 - progress;
    progressCaption.textContent = progress === 0
      ? "Новый круг начался — собираем следующее тепло"
      : `Новый круг · до следующего этапа ${remaining} ${heartWord(remaining)}`;
  }

  sceneUnlock.hidden = count < 500;
  if (previousCount < 500 && count >= 500) openCutscene();
}

function heartWord(value) {
  const lastTwo = value % 100;
  const last = value % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return "сердечек";
  if (last === 1) return "сердечко";
  if (last >= 2 && last <= 4) return "сердечка";
  return "сердечек";
}

function floatHeart() {
  const heart = document.createElement("span");
  heart.className = "floating-heart";
  heart.textContent = Math.random() > 0.28 ? "♥" : "♡";
  heart.style.setProperty("--drift", `${Math.round(Math.random() * 110 - 55)}px`);
  heart.style.setProperty("--spin", `${Math.round(Math.random() * 40 - 20)}deg`);
  heart.style.setProperty("--float-duration", `${(1.7 + Math.random() * 0.8).toFixed(2)}s`);
  heart.style.left = `${Math.round(34 + Math.random() * 32)}%`;
  heartLayer.append(heart);
  heart.addEventListener("animationend", () => heart.remove(), { once: true });
}

function showMessage(text) {
  message.textContent = text;
  message.classList.add("is-visible");
  window.clearTimeout(messageTimer);
  messageTimer = window.setTimeout(() => message.classList.remove("is-visible"), 2400);
}

function playTapSound() {
  if (!soundEnabled) return;
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) return;

  try {
    audioContext ??= new AudioContextType();
    if (audioContext.state === "suspended") void audioContext.resume();

    const now = audioContext.currentTime;
    const notes = [
      { frequency: 660, delay: 0, volume: 0.018 },
      { frequency: 990, delay: 0.055, volume: 0.012 },
    ];

    for (const note of notes) {
      const start = now + note.delay;
      const oscillator = audioContext.createOscillator();
      const envelope = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.frequency, start);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(note.volume, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      oscillator.connect(envelope);
      envelope.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.22);
    }
  } catch {
    // Audio is decorative; sending the heart must work even when audio is blocked.
  }
}

function updateDaysTogether() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  const pragueToday = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
  const start = Date.UTC(2026, 11, 3);
  const today = Date.UTC(pragueToday.year, pragueToday.month - 1, pragueToday.day);
  const difference = Math.round((today - start) / 86_400_000);

  if (difference < 0) {
    const remaining = Math.abs(difference);
    togetherDaysElement.textContent = new Intl.NumberFormat("ru-RU").format(remaining);
    daysLabelElement.textContent = `${dayWord(remaining)} до начала`;
  } else {
    togetherDaysElement.textContent = new Intl.NumberFormat("ru-RU").format(difference);
    daysLabelElement.textContent = `${dayWord(difference)} вместе`;
  }
}

function dayWord(value) {
  const lastTwo = value % 100;
  const last = value % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return "дней";
  if (last === 1) return "день";
  if (last >= 2 && last <= 4) return "дня";
  return "дней";
}

function openCutscene() {
  cutscene.hidden = false;
  cutscene.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  const card = cutscene.querySelector(".cutscene-card");
  card.classList.remove("scene-replay");
  void card.offsetWidth;
  card.classList.add("scene-replay");
  closeSceneButton.focus({ preventScroll: true });
}

function closeCutscene() {
  cutscene.hidden = true;
  cutscene.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  button.focus({ preventScroll: true });
}

async function fetchCurrentCount({ allowDecrease = false } = {}) {
  const response = await fetch("./api/hearts", { cache: "no-store" });
  if (!response.ok) throw new Error("Count request failed");
  const data = await response.json();
  renderCount(data.count, { allowDecrease });
}

function readLocalHeartCount() {
  try {
    const saved = Number(localStorage.getItem(localCountKey) || 0);
    return Number.isSafeInteger(saved) && saved >= 0 ? saved : 0;
  } catch {
    return count;
  }
}

function writeLocalHeartCount(value) {
  try {
    localStorage.setItem(localCountKey, String(value));
  } catch {
    // Keep the live in-memory count if browser storage is disabled.
  }
}

function useLocalCounter() {
  if (!localMode) {
    writeLocalHeartCount(Math.max(readLocalHeartCount(), count));
    localMode = true;
  }
  const savedCount = readLocalHeartCount();
  connectionLabel.textContent = "счётчик здесь";
  connectionLabel.parentElement.classList.remove("is-offline");
  connectionLabel.parentElement.classList.add("is-local");
  counterNote.textContent = "счётчик сохраняется в этом браузере";
  renderCount(savedCount, { allowDecrease: true });
}

function useSharedCounter() {
  localMode = false;
  connectionLabel.textContent = "мы на связи";
  connectionLabel.parentElement.classList.remove("is-offline", "is-local");
  counterNote.textContent = "каждый тап считается · счётчик общий для всех";
}

button.addEventListener("click", async () => {
  button.classList.remove("is-pressed");
  requestAnimationFrame(() => button.classList.add("is-pressed"));
  playTapSound();
  floatHeart();

  if (localMode) {
    const nextCount = readLocalHeartCount() + 1;
    writeLocalHeartCount(nextCount);
    renderCount(nextCount, { animate: true });
    showMessage("Сердечко долетело 💌");
    return;
  }

  try {
    const response = await fetch("./api/hearts", { method: "POST" });
    if (!response.ok) throw new Error("Heart request failed");
    const data = await response.json();
    renderCount(data.count, { animate: true });
    showMessage("Сердечко долетело 💌");
  } catch {
    useLocalCounter();
    const nextCount = readLocalHeartCount() + 1;
    writeLocalHeartCount(nextCount);
    renderCount(nextCount, { animate: true });
    showMessage("Сердечко сохранено в этом браузере 💌");
  }
});

soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  reflectSoundSetting();
  try {
    localStorage.setItem("eva-postcard-sound", soundEnabled ? "on" : "off");
  } catch {
    // Keep the new setting for this page even if storage is unavailable.
  }
  if (soundEnabled) playTapSound();
});

closeSceneButton.addEventListener("click", closeCutscene);
cutsceneBackdrop.addEventListener("click", closeCutscene);
replaySceneButton.addEventListener("click", openCutscene);
sceneAgainButton.addEventListener("click", openCutscene);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !cutscene.hidden) closeCutscene();
});

async function connect() {
  try {
    await fetchCurrentCount();
    useSharedCounter();
  } catch {
    useLocalCounter();
    return;
  }

  if (!("EventSource" in window)) {
    window.setInterval(() => fetchCurrentCount().catch(() => useLocalCounter()), 5000);
    return;
  }

  const events = new EventSource("./api/events");
  events.addEventListener("count", (event) => {
    const data = JSON.parse(event.data);
    renderCount(data.count);
    connectionLabel.textContent = "мы на связи";
    connectionLabel.parentElement.classList.remove("is-offline");
  });
  events.onerror = () => {
    connectionLabel.textContent = "восстанавливаем связь";
    connectionLabel.parentElement.classList.add("is-offline");
  };
}

connect();
updateDaysTogether();
window.setInterval(updateDaysTogether, 30_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) updateDaysTogether();
});

const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
const isScenePreview = new URLSearchParams(window.location.search).get("scene-preview") === "1";
if (isLocalhost && isScenePreview) window.setTimeout(openCutscene, 350);
