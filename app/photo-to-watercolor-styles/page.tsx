import type { Metadata } from "next";
import { PhotoToWatercolorStylesPage } from "@/components/native/PhotoToWatercolorStylesPage";
import { siteConfig, findRoute } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Photo to Watercolor Styles — Four Presets to Try",
  description:
    "Try Loose Wash, Pen and Wash, Fine Detail and Soft Edge on one photo, compare wash, detail and ink lines, then fix muddy or lost detail.",
  alternates: { canonical: "/photo-to-watercolor-styles/" },
};

export default async function Page() {
  const route = findRoute("/photo-to-watercolor-styles/") ?? siteConfig.routes[0];
  const content = (await import("@/content/photo-to-watercolor-styles.json")).default;
  return (
    <PhotoToWatercolorStylesPage
      route={route}
      content={content}
      config={siteConfig}
    />
  );
}
