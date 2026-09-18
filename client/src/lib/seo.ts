import { useEffect, useMemo } from "react";

/**
 * Dependency-free SEO head manager for a fully client-rendered SPA.
 *
 * Route metadata is written imperatively into `document.head`, always updating
 * the tags that already exist in `index.html` (creating them only when a tag is
 * missing). This gives us three things:
 *
 *   1. Crawlers that execute JavaScript (Googlebot, Bingbot) see a correct,
 *      unique title/description/canonical per route.
 *   2. Social scrapers, which do not execute JavaScript, keep reading the
 *      high-quality static defaults from `index.html`.
 *   3. No duplicate `<meta>` tags are ever emitted.
 *
 * Page-specific structured data is emitted with a `data-seo-jsonld` marker so it
 * can be swapped on navigation, while the site-wide JSON-LD graph declared in
 * `index.html` (Organization / WebSite / SoftwareApplication) is never touched.
 */

export interface JsonLdNode {
  "@context"?: string;
  "@type"?: string;
  [key: string]: unknown;
}

/** Site-wide SEO constants. Keep in sync with `index.html`. */
export const SITE = {
  name: "TalkBuddys",
  url: "https://talkbuddys.com",
  locale: "en_IN",
  twitterHandle: "@talkbuddys",
  logo: "/talkbuddys.svg",
  ogImage: "/opengraph.jpg",
  ogImageAlt: "TalkBuddys — real conversations with real, verified people",
  defaultTitle:
    "TalkBuddys — Talk to Verified Companions on Voice & Video Calls",
  defaultDescription:
    "Talk one-on-one with ID-verified companions over voice or video call, any time of day. Pay per minute from your wallet — no subscriptions, no bots, no judgement.",
} as const;

/** Public marketing/legal pages: fully indexable. */
export const INDEXABLE_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

/** In-app pages: keep them out of the index, but let crawlers follow links. */
export const NOINDEX_ROBOTS = "noindex, follow";

/** Auth and account flows: nothing to index, nothing worth following. */
export const NOINDEX_NOFOLLOW_ROBOTS = "noindex, nofollow";

const JSON_LD_MARKER = "data-seo-jsonld";

export interface SeoOptions {
  /** Document title for the route. */
  title: string;
  /** Meta description for the route. */
  description: string;
  /**
   * Route path used to build the canonical URL, e.g. `/safety`. Omit it for
   * pages that must not declare a canonical URL (for example the 404 page) —
   * any existing canonical tag is then removed.
   */
  path?: string;
  /** Robots directive. Defaults to {@link INDEXABLE_ROBOTS}. */
  robots?: string;
  /** Open Graph object type. Defaults to `website`. */
  type?: "website" | "article";
  /** Alt text for the Open Graph image. */
  imageAlt?: string;
  /** Structured data blocks rendered for this route only. */
  jsonLd?: JsonLdNode | JsonLdNode[];
}

/** Resolve a root-relative path into an absolute URL on the canonical host. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalised = path.startsWith("/") ? path : `/${path}`;
  return `${SITE.url}${normalised}`;
}

function setMeta(
  attribute: "name" | "property",
  key: string,
  content: string,
): void {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`,
  );
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function setLink(rel: string, href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>(
    `link[rel="${rel}"]`,
  );
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", rel);
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
}

function removeLink(rel: string): void {
  document.head.querySelector(`link[rel="${rel}"]`)?.remove();
}

function setJsonLd(blocks: JsonLdNode[]): void {
  document.head
    .querySelectorAll(`script[${JSON_LD_MARKER}]`)
    .forEach((node) => node.remove());

  for (const block of blocks) {
    const script = document.createElement("script");
    script.setAttribute("type", "application/ld+json");
    script.setAttribute(JSON_LD_MARKER, "");
    script.textContent = JSON.stringify(block);
    document.head.appendChild(script);
  }
}

/**
 * Apply route metadata to the document head. Safe to call on every navigation;
 * it overwrites values instead of appending new tags.
 */
export function applySeo(options: SeoOptions): void {
  if (typeof document === "undefined") return;

  const {
    title,
    description,
    path,
    robots = INDEXABLE_ROBOTS,
    type = "website",
    imageAlt = SITE.ogImageAlt,
    jsonLd,
  } = options;

  const url = path
    ? absoluteUrl(path)
    : typeof window !== "undefined"
      ? window.location.href
      : SITE.url;
  const image = absoluteUrl(SITE.ogImage);

  document.title = title;
  setMeta("name", "description", description);
  setMeta("name", "robots", robots);
  if (path) {
    setLink("canonical", url);
  } else {
    removeLink("canonical");
  }

  setMeta("property", "og:type", type);
  setMeta("property", "og:site_name", SITE.name);
  setMeta("property", "og:locale", SITE.locale);
  setMeta("property", "og:url", url);
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:image", image);
  setMeta("property", "og:image:secure_url", image);
  setMeta("property", "og:image:alt", imageAlt);

  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:site", SITE.twitterHandle);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setMeta("name", "twitter:image", image);
  setMeta("name", "twitter:image:alt", imageAlt);

  const blocks = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];
  setJsonLd(blocks);
}

/**
 * React hook that keeps `document.head` in sync with the current route.
 *
 * ```tsx
 * useSeo({ title, description, path: "/safety" });
 * ```
 */
export function useSeo(options: SeoOptions): void {
  const { title, description, path, robots, type, imageAlt, jsonLd } = options;

  // Serialise structured data so the effect only re-runs when it really changes.
  const jsonLdKey = useMemo(
    () =>
      jsonLd ? JSON.stringify(Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : "",
    [jsonLd],
  );

  const jsonLdBlocks = useMemo<JsonLdNode[] | undefined>(
    () => (jsonLdKey ? (JSON.parse(jsonLdKey) as JsonLdNode[]) : undefined),
    [jsonLdKey],
  );

  useEffect(() => {
    applySeo({
      title,
      description,
      path,
      robots,
      type,
      imageAlt,
      jsonLd: jsonLdBlocks,
    });
  }, [title, description, path, robots, type, imageAlt, jsonLdBlocks]);
}

// ─── Structured data builders ──────────────────────────────────

export function webPageJsonLd({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): JsonLdNode {
  const url = absoluteUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: "en",
    isPartOf: { "@id": `${SITE.url}/#website` },
    publisher: { "@id": `${SITE.url}/#organization` },
  };
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqJsonLd(
  items: Array<{ question: string; answer: string }>,
): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

/** WebPage + BreadcrumbList pair used by the public legal/documentation pages. */
export function legalPageJsonLd({
  title,
  description,
  path,
  name,
}: {
  title: string;
  description: string;
  path: string;
  name: string;
}): JsonLdNode[] {
  return [
    webPageJsonLd({ title, description, path }),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name, path },
    ]),
  ];
}