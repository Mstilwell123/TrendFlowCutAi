import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "playwright"],
  async redirects() {
    return [
      { source: "/review", destination: "/app/review", permanent: false },
      { source: "/research", destination: "/app/research", permanent: false },
      { source: "/jobs", destination: "/app/jobs", permanent: false },
      { source: "/billing", destination: "/app/billing", permanent: false },
      { source: "/editor/:id", destination: "/app/editor/:id", permanent: false },
      { source: "/publish/:id", destination: "/app/publish/:id", permanent: false },
    ];
  },
};

export default nextConfig;
