import "./reader.css";
import { mount } from "virtual:candidate";
import { nextFrame, percentile } from "./timing";

const target = document.querySelector<HTMLElement>("#mount")!;

function fingerprint(element: Element): unknown {
  return [
    element.localName,
    element.getAttributeNames().sort().map((name) => [name, element.getAttribute(name)]),
    element.childElementCount
      ? [...element.children].map(fingerprint)
      : element.textContent?.trim(),
  ];
}

async function measureMounts() {
  const samples = [];
  for (let i = 0; i < 120; i++) {
    await nextFrame();
    const start = performance.now();
    const unmount = mount(target);
    const word = target.querySelector("#word");
    if (!word?.getBoundingClientRect().width) throw new Error("The word was not laid out");
    const elapsed = performance.now() - start;
    if (i >= 20) samples.push(elapsed);
    await unmount();
  }

  const unmount = mount(target);
  const structure = fingerprint(target.firstElementChild!);
  await unmount();
  return {
    medianMs: percentile(samples, 0.5),
    p95Ms: percentile(samples, 0.95),
    samples: samples.length,
    structure,
  };
}

Object.assign(window, { measureMounts });
