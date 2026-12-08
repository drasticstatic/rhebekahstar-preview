import type { NextConfig } from "next";

/*
 * A static export: `npm run build` writes plain files into out/, and nothing
 * here ever runs on a server.
 *
 * Two values may be handed in from outside when the site is built:
 *
 *   NEXT_PUBLIC_BASE_PATH   the folder the site is served from. Empty on the
 *                           owner's own address (served at the root). The
 *                           preview is served from a folder, and its workflow
 *                           sets this.
 *   NEXT_PUBLIC_PREVIEW     "1" builds the preview: the whole ride under a
 *                           ribbon that says who set it up. Anything else
 *                           builds what src/data/site.ts asks for (`ready`).
 */
const preview = process.env.NEXT_PUBLIC_PREVIEW === "1";
const builtIn = (process.env.GITHUB_REPOSITORY ?? "").toLowerCase();

/* The preview can never switch itself on at the owner's own address. Only the owner's `ready` does that. */
if (preview && builtIn.startsWith("rhebekahstar/")) {
  throw new Error(
    "NEXT_PUBLIC_PREVIEW is set inside the owner's organisation. The preview is only ever built on the preview " +
      "mirror. On the owner's address the whole site is shown by `ready` in src/data/site.ts, when the owner asks.",
  );
}

const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
  images: { unoptimized: true },
  trailingSlash: true,
  reactStrictMode: true,
  // Stops Next's build from handing an upgrade to an AI agent; upgrades come as pinned, tested PRs.
  experimental: { agentUpgrade: false },
};

export default nextConfig;
