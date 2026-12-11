/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // le driver MongoDB doit rester côté serveur
  serverExternalPackages: ["mongodb"],
};
export default nextConfig;
