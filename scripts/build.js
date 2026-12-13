import { chmod, copyFile, cp, mkdir, readFile } from "node:fs/promises";

import * as esbuild from "esbuild";

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

await mkdir("dist", { recursive: true });

await esbuild.build({
  entryPoints: ["bin/lavish-axi.js"],
  outfile: "dist/cli.mjs",
  bundle: true,
  packages: "external",
  platform: "node",
  format: "esm",
  target: "node22",
  define: {
    "process.env.LAVISH_AXI_BUILD_VERSION": JSON.stringify(packageJson.version),
  },
});

await chmod("dist/cli.mjs", 0o755);

await esbuild.build({
  entryPoints: ["bin/lavish-axi-server.js"],
  outfile: "dist/server.mjs",
  bundle: true,
  packages: "external",
  platform: "node",
  format: "esm",
  target: "node22",
  plugins: [
    {
      name: "external-cli",
      setup(build) {
        build.onResolve({ filter: /^\.\/lavish-axi\.js$/ }, () => ({
          path: "./cli.mjs",
          external: true,
        }));
      },
    },
  ],
});
await chmod("dist/server.mjs", 0o755);

await copyFile("src/chrome-client.js", "dist/chrome-client.js");
await copyFile("src/chrome.css", "dist/chrome.css");
await mkdir("dist/design", { recursive: true });
await copyFile("node_modules/daisyui/daisyui.css", "dist/design/daisyui.css");
await copyFile("node_modules/daisyui/themes.css", "dist/design/daisyui-themes.css");
await copyFile("node_modules/@tailwindcss/browser/dist/index.global.js", "dist/design/tailwindcss-browser.js");
await copyFile("node_modules/mermaid/dist/mermaid.min.js", "dist/design/mermaid.js");

// Whiteboard frame: a self-contained browser bundle (Excalidraw + the Mermaid
// converter + its exactly-pinned mermaid + React) served from
// /whiteboard-assets/ by an embedded frame for every rendered Mermaid diagram
// in a `.mermaid` container.
// Everything is vendored so the eagerly loaded whiteboards work fully offline.
await mkdir("dist/whiteboard", { recursive: true });
await esbuild.build({
  entryPoints: { whiteboard: "src/whiteboard-frame.js" },
  outdir: "dist/whiteboard",
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  conditions: ["production"],
  // Excalidraw 0.18.1 appends a CDN fallback even with EXCALIDRAW_ASSET_PATH set.
  // Fail the build on a dependency change rather than ship a remote font source.
  plugins: [
    {
      name: "local-whiteboard-fonts",
      setup(build) {
        let patched = false;
        build.onLoad({ filter: /[\\/]excalidraw[\\/]dist[\\/]prod[\\/]chunk-.*\.js$/ }, async ({ path }) => {
          const source = await readFile(path, "utf8");
          const contents = source.replace(
            /"ASSETS_FALLBACK_URL",`https:[^;]+?\/dist\/prod\/`/,
            '"ASSETS_FALLBACK_URL",location.origin+"/whiteboard-assets/"',
          );
          if (contents !== source) patched = true;
          return { contents, loader: "js" };
        });
        build.onEnd(() => {
          if (!patched) throw new Error("Review the pinned Excalidraw font fallback before building.");
        });
      },
    },
  ],
  loader: { ".woff2": "file", ".woff": "file", ".ttf": "file" },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.IS_PREACT": '"false"',
  },
});

// Excalidraw lazily fetches canvas fonts from `EXCALIDRAW_ASSET_PATH/fonts/`.
// Copy every family, including Xiaolai for CJK glyphs.
await cp("node_modules/@excalidraw/excalidraw/dist/prod/fonts", "dist/whiteboard/fonts", { recursive: true });
