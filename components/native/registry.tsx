import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { Ai80sRetroPhotoGeneratorPage } from "./Ai80sRetroPhotoGeneratorPage";
import { HomePage } from "./HomePage";
import { ContactPage } from "./ContactPage";
import { CookiesPage } from "./CookiesPage";
import { GuidePage } from "./GuidePage";
import { PhotoToPaintingPage } from "./PhotoToPaintingPage";
import { PhotoToPenAndWashPage } from "./PhotoToPenAndWashPage";
import { PhotoToWatercolorPortraitPage } from "./PhotoToWatercolorPortraitPage";
import { PricingPage } from "./PricingPage";
import { PrivacyPage } from "./PrivacyPage";
import { RefundPage } from "./RefundPage";
import { TermsPage } from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/ai-80s-retro-photo-generator/": Ai80sRetroPhotoGeneratorPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/guide/": GuidePage,
  "/photo-to-painting/": PhotoToPaintingPage,
  "/photo-to-pen-and-wash/": PhotoToPenAndWashPage,
  "/photo-to-watercolor-portrait/": PhotoToWatercolorPortraitPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};
