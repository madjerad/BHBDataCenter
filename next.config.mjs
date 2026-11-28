/** @type {import('next').NextConfig} */
const nextConfig = {
  // le driver MongoDB doit rester côté serveur
  serverExternalPackages: ["mongodb"],
};
export default nextConfig;
