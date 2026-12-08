import "./globals.css";

export const metadata = {
  title: "NeuroFit AI · Evaluación de fatiga cognitiva y estrés",
  description: "Mide tu nivel de fatiga mental con tu cámara y tu pantalla táctil. FICCT - UAGRM.",
  icons: { icon: "/escudo-ficct.png" },
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0a3a41" };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Instrument+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
