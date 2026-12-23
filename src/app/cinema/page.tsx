import type { Metadata } from "next";
import CozyCinemaView from "@/components/cinema/cozy-cinema-view";

export const metadata: Metadata = {
  title: "Cozy Cinema — Watch Together",
  description:
    "Watch YouTube or local movies in lockstep with your partner, complete with cozy theater lighting, opt-in voice & mini face-cam, persistent couple chat, and floating reactions.",
};

export default function CinemaPage() {
  return <CozyCinemaView />;
}
