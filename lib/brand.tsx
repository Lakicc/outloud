/* JSX used by next/og to draw the app icon and the share image. Satori supports a subset of CSS. */

const BARS = [0.1875, 0.5, 0.3125]; // bar heights from the logo mark, as a share of the tile

export function BrandTile({ size, radius = 0.28 }: { size: number; radius?: number }) {
  const barWidth = size * 0.1125;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: size * 0.1125,
        background: "#1b3df2",
        borderRadius: size * radius,
      }}
    >
      {BARS.map((h, i) => (
        <div
          key={i}
          style={{ width: barWidth, height: size * h, background: "#ffffff", borderRadius: barWidth }}
        />
      ))}
    </div>
  );
}
