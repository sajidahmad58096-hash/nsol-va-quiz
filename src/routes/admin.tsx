import { createFileRoute } from "@tanstack/react-router";
import { AssessmentPortal } from "@/components/AssessmentPortal";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Hiring Manager Dashboard — NSOL BPO Assessment" },
      { name: "description", content: "Sign in to review candidate results and manage the assessment." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Hiring Manager Dashboard — NSOL BPO Assessment" },
      { property: "og:description", content: "Authorized NSOL BPO staff only." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssessmentPortal,
});
