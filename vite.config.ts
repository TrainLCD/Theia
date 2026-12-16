import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { defineConfig, lazyPlugins } from "vite-plus";
import { devtools } from "@tanstack/devtools-vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

const require = createRequire(import.meta.url);

const config = defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  resolve: { tsconfigPaths: true },
  test: {
    alias: {
      "nitro/h3": require.resolve("nitro/h3"),
      nitro: require.resolve("nitro"),
    },
  },
  plugins: lazyPlugins(() => [
    {
      name: "theia-service-worker",
      apply: "build",
      applyToEnvironment: (environment) => environment.name === "client",
      generateBundle() {
        const worker = readFileSync(new URL("./src/pwa/sw.js", import.meta.url), "utf8");
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `// Build ${randomUUID()}\n${worker}`,
        });
      },
    },
    devtools(),
    nitro({
      serverDir: "server",
      ignore: ["**/*.test.ts", "**/*.spec.ts"],
      rollupConfig: { external: [/^@sentry\//] },
    }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ]),
});

export default config;
