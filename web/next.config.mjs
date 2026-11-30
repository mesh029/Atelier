/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@atelier/chess'],
  serverExternalPackages: ['pdfjs-dist', 'tesseract.js'],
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
