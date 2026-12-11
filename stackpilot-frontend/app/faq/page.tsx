import { Metadata } from "next";
import FaqClient from "./FaqClient";

export const metadata: Metadata = {
  title: "FAQ | StackPilot",
  description:
    "Common questions about StackPilot's AI resume optimization, ATS scoring accuracy, job sourcing, and free-tier limits.",
};

export default function FAQPage() {
  return <FaqClient />;
}
