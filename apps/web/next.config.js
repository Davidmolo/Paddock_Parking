const path = require("path");

/** @type {import("next").NextConfig} */
const nextConfig = {
  turbopack: {
    root: path.join(__dirname, "../.."),
  },
  async redirects() {
    return [
      {
        source: "/book/templates",
        destination: "/david-templates",
        permanent: false,
      },
      {
        source: "/book/templates/:id",
        destination: "/david-templates/:id",
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
