import htmlPlugin from "@chialab/esbuild-plugin-html";

const config = {
  assetNames: "assets/[name]-[hash]",
  bundle: true,
  chunkNames: "[ext]/[name]-[hash]",
  entryPoints: ["src/index.html"],
  write: true,
  outdir: "dist",
  plugins: [htmlPlugin()],
};

export { config };
