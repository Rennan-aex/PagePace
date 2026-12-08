process.env.SA2_PKG ??= "com.pagepace.sa7";
const { evaluate } = await import("../../s-a2-pdf/scripts/cdp.mjs");

const result = await evaluate(`(async () => {
  const reader = document.querySelector(".reader");
  const word = document.querySelector("#word");
  const playIcon = document.querySelector(".play-icon");
  const countdown = document.querySelector("#countdown");
  const state = () => reader.dataset.state;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  function checkCountdown(number) {
    check(state() === "countdown" && !countdown.hidden && countdown.textContent === number,
      "Expected countdown number " + number);
  }

  check(!document.hidden && state() === "paused", "Open a new session of the S-A7 app");
  const words = [...reader.querySelectorAll(".words span")];
  const fontSize = getComputedStyle(word).fontSize;
  check(reader.querySelectorAll(".words").length === 1 && words.length === 5 &&
    words.every((node) => getComputedStyle(node).fontSize === fontSize),
    "Expected just one row with one font size");
  check(words.filter((node) => getComputedStyle(node).opacity === "0.3").length === 2 &&
    words.filter((node) => getComputedStyle(node).opacity === "0.1").length === 2,
    "Expected two nearer words and two farther words");

  const icons = [...reader.querySelectorAll(".control-icon, .settings-icon")];
  const gearWidth = reader.querySelector(".settings-icon").getBoundingClientRect().width;
  check(gearWidth >= reader.querySelector(".back-icon").getBoundingClientRect().width,
    "The settings icon must be large enough");
  for (const icon of icons) {
    const bounds = icon.getBoundingClientRect();
    const button = icon.parentElement.getBoundingClientRect();
    check(button.width === button.height, "The button must be circular");
    check(Math.abs(bounds.left + bounds.right - button.left - button.right) < 0.1 &&
      Math.abs(bounds.top + bounds.bottom - button.top - button.bottom) < 0.1,
      "The icon must be centered");
  }
  const bottomMargin = reader.getBoundingClientRect().bottom -
    reader.querySelector(".steps").getBoundingClientRect().bottom;
  check(bottomMargin >= 20, "The bottom controls need a margin of at least 20 px");

  const earlier = [...reader.querySelectorAll('[data-offset^="-"]')];
  const later = [...reader.querySelectorAll("[data-offset]:not([data-offset^='-'])")];
  const wordTop = word.getBoundingClientRect().top;
  check(earlier.every((node) => !node.textContent) && later.every((node) => node.textContent),
    "The first word must show only later context");
  const advance = reader.querySelector('[data-step="5"]');
  advance.click();
  advance.click();
  check([...earlier, ...later].every((node) => node.textContent),
    "A word in the middle must show context on both sides");
  reader.querySelector('[data-position="end"]').click();
  check(earlier.every((node) => node.textContent) && later.every((node) => !node.textContent),
    "The last word must show only earlier context");
  check(Math.abs(word.getBoundingClientRect().top - wordTop) < 0.1,
    "Missing context must not move the current word vertically");
  reader.querySelector('[data-position="start"]').click();

  // Clicking the inner icon must start playback without the click pausing it again.
  playIcon.click();
  await wait(120);
  checkCountdown("3");
  countdown.click();
  check(state() === "paused", "Tapping during the countdown must pause");

  async function observeCountdown() {
    const started = performance.now();
    const numbers = [];
    playIcon.click();
    while (state() === "countdown" && performance.now() - started < 2500) {
      if (!countdown.hidden && countdown.textContent !== numbers.at(-1)) {
        numbers.push(countdown.textContent);
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    check(state() === "reading" && countdown.hidden, "The countdown must lead to reading");
    return { numbers, durationMs: Math.round(performance.now() - started) };
  }

  const wakeLock = navigator.wakeLock;
  check(wakeLock, "Screen wake lock must be available in the Android WebView");
  const request = wakeLock.request;
  const locks = [];
  wakeLock.request = async function (type) {
    const lock = await request.call(this, type);
    locks.push(lock);
    return lock;
  };
  try {
    const first = await observeCountdown();
    check(first.numbers.join("") === "321" && first.durationMs >= 1450 && first.durationMs <= 1750,
      "Expected a 1.5-second numbered countdown, got " + JSON.stringify(first));
    check(locks.length === 1 && !locks[0].released, "Reading must keep the screen awake");
    word.click();
    await wait(100);
    check(locks[0].released, "Pause must release the screen wake lock");

    const resumed = await observeCountdown();
    check(resumed.numbers.length === 0 && resumed.durationMs >= 450 && resumed.durationMs <= 700,
      "Expected a half-second countdown without numbers on resume, got " + JSON.stringify(resumed));
    check(locks.length === 2 && !locks[1].released, "Resuming must reacquire the screen wake lock");
    word.click();
    await wait(100);
    check(locks[1].released, "Pausing again must release the screen wake lock");
    return { words: words.length, fontSize, bottomMargin, centeredIcons: icons.length,
      checkedPassageEdges: true, first, resumed, screenLockReleased: true };
  } finally {
    wakeLock.request = request;
    if (state() !== "paused") word.click();
  }
})()`, 15_000);
console.log(JSON.stringify(result, null, 2));
