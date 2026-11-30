import type { NextConfig } from "next";

const backend = (process.env.SOLAR_API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/api/health", destination: `${backend}/health` },
      { source: "/api/predict", destination: `${backend}/predict` },
      { source: "/api/forecast", destination: `${backend}/forecast` },
    ];
  },
};

export default nextConfig;
