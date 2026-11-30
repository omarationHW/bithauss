import { ImageResponse } from "next/og";

export const alt = "BitHauss · Bienes raíces certificados";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Vista previa genérica al compartir cualquier página del sitio. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 55%, #059669 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, opacity: 0.9 }}>
          BitHauss
        </div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 800, lineHeight: 1.05, marginTop: 24 }}>
          Bienes raíces certificados
        </div>
        <div style={{ display: "flex", fontSize: 34, marginTop: 28, opacity: 0.85, maxWidth: 900 }}>
          Compra, vende y renta con certificación BRC: documentación verificada y operaciones seguras.
        </div>
      </div>
    ),
    size,
  );
}
