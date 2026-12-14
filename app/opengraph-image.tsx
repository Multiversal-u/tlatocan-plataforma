import { ImageResponse } from "next/og";

export const alt =
  "Club de Debate Tlatocan — Facultad de Contaduría y Administración, UNAM";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 76px",
          background: "linear-gradient(135deg, #112242 0%, #1b315a 100%)",
          color: "#f7f5f0",
          position: "relative",
        }}
      >
        {/* Esquina piramidal dorada decorativa */}
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
          }}
        >
          <div style={{ width: 140, height: 22, background: "#c5a059" }} />
          <div style={{ width: 96, height: 22, background: "#f7f5f0", opacity: 0.25 }} />
          <div style={{ width: 52, height: 22, background: "#c5a059", opacity: 0.65 }} />
        </div>

        {/* Cabecera */}
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 48, height: 3, background: "#c5a059" }} />
          <div
            style={{
              fontSize: 20,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#c5a059",
              fontWeight: 600,
            }}
          >
            Club de Debate Tlatocan · FCA UNAM
          </div>
        </div>

        {/* Titular monumental */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div
            style={{
              fontSize: 92,
              fontWeight: 200,
              lineHeight: 0.96,
              letterSpacing: "0.04em",
              color: "#f7f5f0",
            }}
          >
            HABLAR BIEN
          </div>
          <div
            style={{
              fontSize: 52,
              fontWeight: 200,
              lineHeight: 1.1,
              color: "#f7f5f0",
              opacity: 0.92,
            }}
          >
            también se entrena.
          </div>
          <div style={{ marginTop: 14, width: 180, height: 4, background: "#c5a059" }} />
        </div>

        {/* Pie con ejes */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(247,245,240,0.18)",
            paddingTop: 26,
          }}
        >
          <div style={{ display: "flex", gap: 16 }}>
            {["Protocolo ONU", "Cámara de Senadores", "100% Gratuito · FCA UNAM"].map(
              (pill) => (
                <div
                  key={pill}
                  style={{
                    padding: "10px 20px",
                    borderRadius: 999,
                    border: "1px solid rgba(247,245,240,0.22)",
                    background: "rgba(247,245,240,0.08)",
                    fontSize: 18,
                    color: "#f7f5f0",
                  }}
                >
                  {pill}
                </div>
              )
            )}
          </div>
          <div style={{ fontSize: 18, color: "#c5a059", fontWeight: 500 }}>
            Seminario Estudiantil
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
