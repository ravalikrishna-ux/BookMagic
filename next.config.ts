import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["onnxruntime-node", "sharp"],
};

export default nextConfig;
