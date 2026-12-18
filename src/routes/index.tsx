import { createFileRoute } from "@tanstack/react-router";
import { AssessmentPortal } from "@/components/AssessmentPortal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NSOL BPO — Real Estate VA Skill Assessment" },
      {
        name: "description",
        content:
          "A 60-question, 60-minute practical assessment for real estate virtual assistants, with timed and practice modes.",
      },
      { property: "og:title", content: "NSOL BPO — Real Estate VA Skill Assessment" },
      {
        property: "og:description",
        content:
          "Operational screening for real estate virtual assistants across eight domains, from transaction coordination to bookkeeping.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssessmentPortal,
});
