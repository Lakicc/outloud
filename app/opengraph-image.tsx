import { ImageResponse } from "next/og";
import { BrandTile } from "@/lib/brand";

export const alt = "Outloud: say it out loud, it's on your list";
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
          padding: 72,
          background: "linear-gradient(180deg, #7aaaf6 0%, #9ec2f9 45%, #dce8fc 100%)",
          color: "#0c0d12",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <BrandTile size={64} radius={0.28} />
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>Outloud</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 104, fontWeight: 700, lineHeight: 1.04, letterSpacing: -4 }}>
            Say it out loud.
          </div>
          <div style={{ fontSize: 104, fontWeight: 700, lineHeight: 1.04, letterSpacing: -4 }}>
            It&apos;s on your list.
          </div>
          <div style={{ marginTop: 28, fontSize: 34, color: "#26324d", maxWidth: 820 }}>
            Speak a task and get a date, priority and tags. Everything stays in your browser.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
