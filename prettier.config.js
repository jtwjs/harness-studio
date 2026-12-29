/** @type {import("prettier").Config & import("prettier-plugin-tailwindcss").PluginOptions} */
export default {
  plugins: ["prettier-plugin-tailwindcss"],
  tailwindStylesheet: "./apps/playback/web/src/app/styles/index.css",
  tailwindFunctions: ["cn", "cva"],
};
