import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const WEB_SRC = "apps/*/web/src";
const WEB_TSCONFIGS = "apps/*/web/tsconfig.json";

const SLICED_LAYERS = ["pages", "widgets", "features", "entities"];
const LAYERS = ["app", ...SLICED_LAYERS, "shared"];

const layerElements = LAYERS.map((layer) =>
  SLICED_LAYERS.includes(layer)
    ? {
        type: layer,
        pattern: `${WEB_SRC}/${layer}/*`,
        partialMatch: false,
        capture: ["webApp", "slice"],
      }
    : {
        type: layer,
        pattern: `${WEB_SRC}/${layer}`,
        partialMatch: false,
        capture: ["webApp"],
      },
);

const importLowerLayers = LAYERS.slice(0, -1).map((layer, index) => ({
  from: { element: { type: layer } },
  allow: {
    to: LAYERS.slice(index + 1).map((lowerLayer) => ({
      element: {
        type: lowerLayer,
        captured: { webApp: "{{ from.element.captured.webApp }}" },
        ...(SLICED_LAYERS.includes(lowerLayer) && {
          fileInternalPath: "index.ts",
        }),
      },
    })),
  },
}));

export default defineConfig(
  globalIgnores(["**/dist/"]),
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["apps/*/web/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    files: [`${WEB_SRC}/**/*.{ts,tsx}`],
    extends: [importX.flatConfigs.typescript],
    plugins: { boundaries, "import-x": importX },
    settings: {
      "import-x/resolver-next": [
        createTypeScriptImportResolver({ project: WEB_TSCONFIGS }),
      ],
      "import/resolver": { typescript: { project: WEB_TSCONFIGS } },
      "boundaries/elements": layerElements,
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          checkUnknownLocals: true,
          policies: importLowerLayers,
        },
      ],
      "import-x/no-cycle": "error",
      "import-x/no-unresolved": ["error", { includeTypes: true }],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: SLICED_LAYERS.map((layer) => `@/${layer}/*/**`),
              message: "슬라이스 밖에서는 그 슬라이스의 index.ts만 import 한다",
            },
          ],
        },
      ],
    },
  },
);
