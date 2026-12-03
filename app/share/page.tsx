import type { Metadata } from "next";
import { SharedList } from "@/components/app/SharedList";

export const metadata: Metadata = {
  title: "Shared list · Outloud",
  robots: { index: false },
};

export default function SharePage() {
  return <SharedList />;
}
