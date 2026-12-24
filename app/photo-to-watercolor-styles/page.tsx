import { PhotoToWatercolorStylesPage } from "@/components/native/PhotoToWatercolorStylesPage";
import { routeFor } from "@/lib/content-loader";

export const dynamicParams = false;
export const dynamic = "force-static";

type Params = { params: Promise<{ path: string[] }> };

export async function generateMetadata() {
  const route = routeFor("/photo-to-watercolor-styles/");
  const title = route?.title ?? "Photo to Watercolor Styles";
  const description = route?.description ?? "";
  return {
    title,
    description,
    alternates: { canonical: route?.canonical ?? "/photo-to-watercolor-styles/" },
    robots: route?.index === false ? { index: false, follow: false } : undefined,
  };
}

export default async function Page({ params }: Params) {
  const { path } = await params;
  const route = routeFor(`/${path.join("/")}/`);
  if (!route) return null;
  const content = (await import("@/content/photo-to-watercolor-styles.json")).default;
  const config = (await import("@/lib/site-config")).default;
  return <PhotoToWatercolorStylesPage content={content as never} route={route} config={config} />;
}

export async function generateStaticParams() {
  return [{ path: ["photo-to-watercolor-styles"] }];
}
