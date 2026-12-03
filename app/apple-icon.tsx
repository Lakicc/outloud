import { ImageResponse } from "next/og";
import { BrandTile } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  // iOS rounds the corners itself, so the tile is square.
  return new ImageResponse(<BrandTile size={180} radius={0} />, size);
}
