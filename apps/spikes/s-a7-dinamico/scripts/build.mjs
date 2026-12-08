import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { compile, parse } from "svelte/compiler";
import { build } from "vite";

const readerFile = resolve("src/PausedReader.svelte");
const fixture = await readFile(readerFile, "utf8");
const candidates = ["plain", "preact", "solid", "svelte"];

function preactElement(node) {
  if (node.type === "Text") return node.raw.trim() && JSON.stringify(node.data);
  if (node.type !== "RegularElement") throw new Error(`Unsupported fixture node: ${node.type}`);
  const attributes = Object.fromEntries(node.attributes.map(({ name, value }) => [name, value[0].data]));
  const children = node.fragment.nodes.map(preactElement).filter(Boolean);
  return `h(${[JSON.stringify(node.name), JSON.stringify(attributes), ...children].join(",")})`;
}

const fixtureHtml = JSON.stringify(fixture.trim());
const preactView = parse(fixture, { modern: true }).fragment.nodes.map(preactElement).filter(Boolean)[0];
const entries = {
  plain: `
    const template = document.createElement("template");
    template.innerHTML = ${fixtureHtml};
    export function mount(target) {
      target.append(template.content.cloneNode(true));
      return () => target.replaceChildren();
    }`,
  preact: `
    import { h, render } from "preact";
    function Reader() { return ${preactView}; }
    export function mount(target) {
      render(h(Reader), target);
      return () => render(null, target);
    }`,
  solid: `
    import { render, template } from "solid-js/web";
    const reader = template(${fixtureHtml});
    export function mount(target) {
      return render(() => reader(), target);
    }`,
  svelte: `
    import { mount as start, unmount, flushSync } from "svelte";
    import Reader from "virtual:paused-reader";
    export function mount(target) {
      const instance = start(Reader, { target });
      flushSync();
      return () => unmount(instance);
    }`,
};

await build({ configFile: false, base: "./" });

for (const candidate of candidates) {
  const outDir = `dist/mounts/${candidate}`;
  await build({
    configFile: false,
    base: "./",
    build: { outDir, rolldownOptions: { input: "mount.html" } },
    plugins: [{
      name: "mount-candidate",
      resolveId(id) {
        if (id === "virtual:candidate" || id === "virtual:paused-reader") return `\0${id}`;
      },
      load(id) {
        if (id === "\0virtual:candidate") return entries[candidate];
        if (id === "\0virtual:paused-reader") {
          return compile(fixture, { filename: readerFile, generate: "client" }).js;
        }
      },
    }],
  });

  const assets = (await readdir(`${outDir}/assets`)).filter((name) => /\.(js|css)$/.test(name));
  let bytes = 0;
  let gzipBytes = 0;
  for (const asset of assets) {
    const contents = await readFile(`${outDir}/assets/${asset}`);
    bytes += contents.length;
    gzipBytes += gzipSync(contents).length;
  }
  console.log(JSON.stringify({ candidate, bytes, gzipBytes }));
}
