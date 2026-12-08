/** @type {import('next').NextConfig} */
// El navegador (PC o celular) solo habla con la web (puerto 3000). Las llamadas a /api/* se
// reenvían al servicio de IA, así basta compartir UNA dirección y no hay problemas de CORS.
// En Docker se define API_INTERNAL_URL=http://servicio:8000 al construir la imagen.
const destino = (process.env.API_INTERNAL_URL || "http://localhost:8000").replace(/\/$/, "");

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${destino}/:path*` }];
  },
};
export default nextConfig;
