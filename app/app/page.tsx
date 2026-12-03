import type { Metadata } from "next";
import TaskApp from "@/components/app/TaskApp";

export const metadata: Metadata = {
  title: "Outloud",
};

export default function AppPage() {
  return <TaskApp />;
}
