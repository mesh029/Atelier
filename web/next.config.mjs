/** @type {import('next').NextConfig} */
const nextConfig = {
  // Smaller deploy artifacts for Docker / Node hosts.
  output: 'standalone',
  // Phone / LAN testing: Next.js 16 blocks /_next/* from non-localhost hosts
  // unless listed here. Without this the HTML may load but client JS never
  // hydrates — every button looks dead on a real phone.
  allowedDevOrigins: [
    '127.0.0.1',
    '192.168.100.23',
  ],
  transpilePackages: ['@atelier/chess'],
  serverExternalPackages: ['pg', 'embedded-postgres', 'pdfjs-dist', 'tesseract.js'],
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
