import type { NextConfig } from "next";

// The original MYTHRA site now lives under /un1; send old links there.
const movedRoutes = [
  "cast", "checkout", "collaborate", "filmmaker", "funnel-test", "genesis", "legal",
  "method", "path", "pricing", "stories", "studios", "you",
];

const nextConfig: NextConfig = {
  async redirects() {
    return [
      ...movedRoutes.flatMap((route) => [
        { source: `/${route}`, destination: `/un1/${route}`, permanent: false },
        { source: `/${route}/:rest*`, destination: `/un1/${route}/:rest*`, permanent: false },
      ]),
      { source: "/mythra-world.png", destination: "/un1/mythra-world.png", permanent: false },
      // The dragon egg page was removed; old /egg links go to the homepage.
      { source: "/egg", destination: "/", permanent: false },
      { source: "/egg/:rest*", destination: "/", permanent: false },
    ];
  },
  // The cohort ads landing page is a static page in public/join; serve it at /join.
  // Its Pakistani Urdu version (PKR prices, QR payment) is public/join/pk, served at /join/pk.
  // (The old partner funnel that used to live at /join is now at /z1.)
  async rewrites() {
    return {
      beforeFiles: [
        // The homepage is the static "every world starts as an egg" page in public/home.
        // The previous React homepage is still available at /classic.
        { source: "/", destination: "/home/index.html" },
        // Preview of the new cinematic homepage (not linked from the live site yet).
        { source: "/v2", destination: "/v2/index.html" },
        { source: "/v2/", destination: "/v2/index.html" },
        { source: "/join", destination: "/join/index.html" },
        { source: "/join/", destination: "/join/index.html" },
        { source: "/join/pk", destination: "/join/pk/index.html" },
        { source: "/join/pk/", destination: "/join/pk/index.html" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
