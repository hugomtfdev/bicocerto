import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite que o browser acesse os chunks de dev via 127.0.0.1.
  // Sem isso, o Next.js 16 bloqueia o JS e o React não hidrata.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
