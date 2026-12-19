import type { NextConfig } from "next";

const isGithubPagesBuild = process.env.GITHUB_ACTIONS === "true";

const nextConfig: NextConfig = {
  // GitHub Pages serves static files only. The normal Sites build keeps its
  // server output; the Pages workflow enables static export in CI.
  ...(isGithubPagesBuild ? { output: "export" as const } : {}),
};

export default nextConfig;
