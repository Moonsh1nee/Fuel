import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // pnpm monorepo: trace workspace deps (@fuel/shared) into the standalone bundle.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@fuel/shared"],
};

export default nextConfig;
