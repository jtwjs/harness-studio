import { existsSync } from "node:fs";

import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

import {
  testConditionInContext,
  testDescribeTarget,
  testItOnly,
} from "./eslint-rules/test-layers.mjs";

const WEB_SRC = "apps/*/web/src";
const WEB_TSCONFIGS = "apps/*/web/tsconfig.json";

const SLICED_LAYERS = ["pages", "widgets", "features", "entities"];
const LAYERS = ["app", ...SLICED_LAYERS, "shared"];

const elementOf = (layer) =>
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
      };

const SAME_WEB_APP = { webApp: "{{ from.element.captured.webApp }}" };

const importLayers = (from, lowerLayers) => ({
  from: { element: { type: from } },
  allow: {
    to: lowerLayers.map((lowerLayer) => ({
      element: {
        type: lowerLayer,
        captured: SAME_WEB_APP,
        ...(SLICED_LAYERS.includes(lowerLayer) && {
          fileInternalPath: "index.ts",
        }),
      },
    })),
  },
});

const layerPolicies = [
  // app은 생성물을 거쳐 routes를 부른다. routes가 app을 부르면 순환이다.
  importLayers("routes", LAYERS.slice(1)),
  ...LAYERS.slice(0, -1).map((layer, index) =>
    importLayers(layer, LAYERS.slice(index + 1)),
  ),
  {
    from: { element: { type: "app" } },
    allow: {
      to: { file: { categories: "route-tree", captured: SAME_WEB_APP } },
    },
  },
  {
    from: { element: { type: "shared", fileInternalPath: "api/contract.ts" } },
    allow: {
      to: { file: { categories: "server-contract", captured: SAME_WEB_APP } },
      dependency: { kind: "type" },
    },
  },
];

const SLICE_ENTRY_MESSAGE =
  "슬라이스 밖에서는 그 슬라이스의 index.ts만 import 한다";

// index.ts로 내보내면 견본이 빌드한 화면에 들어간다.
const testLayerPolicies = [
  ...layerPolicies,
  ...["app", ...SLICED_LAYERS].map((layer) => ({
    from: { element: { type: layer } },
    allow: {
      to: { file: { categories: "http-sample", captured: SAME_WEB_APP } },
    },
  })),
];

const colocatedTest = {
  create: (context) => ({
    Program: (node) => {
      const target = context.filename.replace(/\.test\.tsx?$/, "");
      // app.<화면>.test.tsx는 app.tsx의 테스트다.
      const targets = [target, target.replace(/(\/app)\.[a-z-]+$/, "$1")];
      if (
        targets.some((path) =>
          [".ts", ".tsx"].some((extension) => existsSync(path + extension)),
        )
      )
        return;
      context.report({
        node,
        message: "테스트는 검증 대상과 같은 폴더에 같은 이름으로 둔다",
      });
    },
  }),
};

const local = {
  rules: {
    "colocated-test": colocatedTest,
    "test-condition-in-context": testConditionInContext,
    "test-describe-target": testDescribeTarget,
    "test-it-only": testItOnly,
  },
};

export default defineConfig(
  globalIgnores([
    "**/dist/",
    "**/*.gen.ts",
    "**/e2e/.records/",
    "**/playwright-report/",
    "**/test-results/",
  ]),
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
      "boundaries/elements": ["routes", ...LAYERS].map(elementOf),
      "boundaries/files": [
        {
          category: "route-tree",
          pattern: `${WEB_SRC}/routeTree.gen.ts`,
          capture: ["webApp"],
        },
        {
          category: "server-contract",
          pattern: "apps/*/server/src/contract.ts",
          capture: ["webApp"],
        },
        {
          category: "http-sample",
          pattern: `${WEB_SRC}/{entities,features}/*/api/*.msw.ts`,
          capture: ["webApp"],
        },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          checkUnknownLocals: true,
          policies: layerPolicies,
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
              message: SLICE_ENTRY_MESSAGE,
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      `${WEB_SRC}/**/*.test.{ts,tsx}`,
      `${WEB_SRC}/app/test/**/*.{ts,tsx}`,
    ],
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          checkUnknownLocals: true,
          policies: testLayerPolicies,
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: `^@/(${SLICED_LAYERS.join("|")})/[^/]+/(?!api/[^/]+\\.msw\\.ts$)`,
              message: SLICE_ENTRY_MESSAGE,
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    plugins: { local },
    rules: { "local/colocated-test": "error" },
  },
  {
    files: ["**/*.{test,spec}.{ts,tsx}"],
    plugins: { local },
    rules: {
      "local/test-condition-in-context": "error",
      "local/test-describe-target": "error",
      "local/test-it-only": "error",
    },
  },
  {
    files: ["**/*.{test,spec}.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...[
          "CallExpression > Literal.arguments[value=/^(Given|When|Then):/]",
          "CallExpression > TemplateLiteral.arguments > TemplateElement:first-child[value.raw=/^(Given|When|Then):/]",
        ].map((selector) => ({
          selector,
          message: "이름에 Given: · When: · Then: 접두를 붙이지 않는다",
        })),
      ],
    },
  },
);
