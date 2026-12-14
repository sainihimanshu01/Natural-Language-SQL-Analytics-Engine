import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    resolveAlias: {
      fs: { browser: "./src/lib/emptyStub.ts" },
      path: { browser: "./src/lib/emptyStub.ts" },
      "react-native": "./src/lib/emptyStub.ts",
      "react-native-fs": "./src/lib/emptyStub.ts",
      "react-native-fetch-blob": "./src/lib/emptyStub.ts",
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
