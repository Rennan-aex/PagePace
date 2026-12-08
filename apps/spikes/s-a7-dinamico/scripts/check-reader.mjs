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
  check(words.length === 15 && words.every((node) => getComputedStyle(node).fontSize === fontSize),
    "Context and current word must use the same font size");
  check(words.filter((node) => getComputedStyle(node).opacity === "0.3").length === 4 &&
    words.filter((node) => getComputedStyle(node).opacity === "0.1").length === 10,
    "Expected four nearer words and ten farther words");

  for (const icon of reader.querySelectorAll(".control-icon")) {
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

  // Clicking the inner icon must start playback without the click pausing it again.
  playIcon.click();
  await wait(200);
  checkCountdown("3");
  countdown.click();
  check(state() === "paused", "Tapping during the countdown must pause");

  playIcon.click();
  await wait(200);
  checkCountdown("3");
  await wait(1000);
  checkCountdown("2");
  await wait(1000);
  checkCountdown("1");
  await wait(1000);
  check(state() === "reading" && countdown.hidden, "The first countdown must lead to reading");
  word.click();

  playIcon.click();
  await wait(200);
  check(state() === "countdown" && countdown.hidden, "A resumed session must count down without numbers");
  await wait(1000);
  check(state() === "reading", "The resumed session must lead to reading");
  word.click();
  return { words: words.length, fontSize, bottomMargin, centeredIcons: 2, firstCountdown: [3, 2, 1], resumed: true };
})()`, 15_000);
console.log(JSON.stringify(result, null, 2));
