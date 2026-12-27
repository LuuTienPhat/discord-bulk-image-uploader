import type { Metadata } from "next";
import { DocsClient } from "@/components/DocsClient";

export const metadata: Metadata = {
  description:
    "Official guide for setting up a Discord Bot, bulk-uploading image folders safely, and troubleshooting Discord API issues.",
};

export default function DocsPage() {
  return <DocsClient />;
}
