import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The brief PDF is rendered on the server with react-pdf, which reads its fonts from disk.
  serverExternalPackages: ["@react-pdf/renderer", "pdf-lib", "@pdf-lib/fontkit"],
  outputFileTracingIncludes: {
    "/projects/[id]/brief.pdf": ["./assets/fonts/**"],
  },
};

export default nextConfig;
