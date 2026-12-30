import type { NativeRouteProps } from "./registry";
import { Closing, Faq, HeroTool, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { WatercolorTool } from "./WatercolorTool";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderCopy } from "@/lib/render-copy";
import { ExampleSample } from "./ExampleSample";
import { imageDerivatives } from "@/lib/images";

function DerivedPicture({
  src,
  alt,
  className,
  width,
  height,
}: {
  src: string;
  alt: string;
  className?: string;
  width: number;
  height: number;
}) {
  const derived = imageDerivatives(src);
  if (!derived) {
    return <img src={src} alt={alt} className={className} width={width} height={height} loading="lazy" decoding="async" fetchPriority="low" />;
  }
  return (
    <picture>
      {derived.sources.map((source) => (
        <source key={source.type} type={source.type} srcSet={source.srcSet} />
      ))}
      <img
        src={src}
        alt={alt}
        className={className}
        width={derived.width}
        height={derived.height}
        loading="lazy"
        decoding="async"
        fetchPriority="low"
      />
    </picture>
  );
}

function SectionVisual({ id }: { id: string }) {
  if (id === "scene-adjustments") {
    return (
      <div className="ss-scroll">
        <table className="ss-table">
          <thead><tr><th>Subject</th><th>What to check</th></tr></thead>
          <tbody>
            <tr><td>Travel landscapes</td><td>the ridge stays visible without a dark border</td></tr>
            <tr><td>Houses</td><td>window divisions and the front steps; let bricks merge</td></tr>
            <tr><td>Bouquets</td><td>a shadow between overlapping pale shapes</td></tr>
            <tr><td>Wedding stationery</td><td>the smallest version you plan to use</td></tr>
          </tbody>
        </table>
      </div>
    );
  }
  if (id === "export-limits") {
    return (
      <div className="ss-scroll">
        <table className="ss-table">
          <thead><tr><th>Finished pixels</th><th>At 300 ppi</th><th>Print size</th></tr></thead>
          <tbody><tr><td>3,600 × 2,400</td><td>÷ 300</td><td>12 × 8 inches</td></tr></tbody>
        </table>
      </div>
    );
  }
  if (id === "choose-a-frame") {
    return (
      <div className="wc-example">
        <figure>
          <DerivedPicture src="/images/ridge.png" alt="A white house stands clear of two overlapping blue ridges in a framing study." width={900} height={600} />
          <figcaption>A framing study: the white house stands clear of the overlapping ridges.</figcaption>
        </figure>
      </div>
    );
  }
  if (id === "paper-and-color") {
    return (
      <div className="ss-scroll">
        <table className="ss-table">
          <thead><tr><th>Check</th><th>What to do</th></tr></thead>
          <tbody>
            <tr><td>Shadows</td><td>inspect the shadow as a single shape</td></tr>
            <tr><td>Texture</td><td>compare it at the scale the card will be read</td></tr>
            <tr><td>Lettering</td><td>reserve a less busy part of the picture</td></tr>
          </tbody>
        </table>
      </div>
    );
  }
  if (id === "studio") {
    return (
      <div className="ss-scroll">
        <table className="ss-table">
          <thead><tr><th>Monthly</th><th>Images included</th><th>Per batch</th></tr></thead>
          <tbody><tr><td>$5</td><td>500</td><td>20</td></tr></tbody>
        </table>
      </div>
    );
  }
  return null;
}

export function HomePage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  const sections = content.sections;
  const last = sections.at(-1);

  return (
    <>
      <SiteHeader config={config} currentPath="/" />
      <main id="main">
        <HeroTool title={content.h1} intro={content.heroText}>
          <WatercolorTool
            strings={ui}
            chooseLabel={ui.choosePhoto}
            sampleLabel={ui.exampleChoose}
          />
        </HeroTool>

        {sections.slice(0, -1).map((section, index) => {
          return (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body}
          >
            {index === 0 ? (
              <div className="wc-example" data-product-demo="public-sample">
                <div className="wc-example-head ss-full">
                  <h3>{ui.exampleTitle}</h3>
                </div>
                <ExampleSample label={ui.exampleChoose} result={ui.exampleResult} sourceAlt={ui.examplePaintedAlt} />
                <div className="wc-example-pair ss-full">
                  <figure>
                    <img src="/example-before.jpg" alt={ui.exampleOriginalAlt} width="900" height="563" loading="lazy" decoding="async" fetchPriority="low" />
                    <figcaption>{ui.exampleOriginal}</figcaption>
                  </figure>
                  <figure>
                    <img src="/example-after.jpg" alt={ui.examplePaintedAlt} width="900" height="563" loading="lazy" decoding="async" fetchPriority="low" />
                    <figcaption>{ui.examplePainted}</figcaption>
                  </figure>
                </div>
              </div>
            ) : null}
            <SectionVisual id={section.id} />
            {section.items ? (
              <div className="ss-points">
                {section.items.map((item) => (
                  <article key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </div>
            ) : null}
            {section.steps ? (
              <ol className="ss-points">
                {section.steps.map((step) => (
                  <li key={step.title}>
                    <div className="ss-sidebar">
                      <h3>{step.title}</h3>
                      <p>{renderCopy(step.body)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            {section.id === "studio" ? (
              <a className="ss-text-link" href="/pricing/">{ui.studioPricing}</a>
            ) : null}
            {section.id === "settings-guide" ? (
              <>
                <a className="ss-text-link" href="/guide/">{ui.guideLink}</a>
                <a className="ss-text-link" href="/guide/">watercolor painting tips for photographers</a>
              </>
            ) : null}
          </Section>
          );
        })}

        {content.faq?.length ? (
          <Section id="faq" title={ui.faqTitle}>
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {last ? (
          <Closing
            id={last.id}
            title={last.title}
            line={last.body}
            action={<a className="ss-button ss-primary" href="#editor">{ui.paintPhoto}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HomePage;
