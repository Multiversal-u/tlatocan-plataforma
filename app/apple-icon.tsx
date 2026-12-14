import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#112242",
          borderRadius: 36,
          border: "4px solid #c5a059",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 82,
            fontWeight: 200,
            color: "#f7f5f0",
            letterSpacing: "0.06em",
            lineHeight: 1,
          }}
        >
          T
        </div>
        <div
          style={{
            marginTop: 10,
            width: 74,
            height: 6,
            background: "#c5a059",
            borderRadius: 3,
          }}
        />
        <div
          style={{
            marginTop: 6,
            width: 102,
            height: 6,
            background: "#f7f5f0",
            borderRadius: 3,
          }}
        />
      </div>
    ),
    { ...size }
  );
}
