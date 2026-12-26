export const SITE_URL = "https://demo.aiti.pw";
export const SITE_NAME = "Pi Web · aiti-ai demo";
export const SITE_DESCRIPTION =
  "Interactive static demo of the AITI Web workbench (pi-web enhanced): real UI and extension host, bilingual tutorial sessions, the full extension catalog, files, models and settings — backed by recorded mock data, no server or model calls.";

export const SHARED_KEYWORDS = [
  "AITI Web",
  "pi-web",
  "aiti",
  "aiti-ai",
  "AI workbench",
  "AI agent",
  "self-hosted AI",
  "extension host",
  "static demo",
  "mock data",
  "developer tools",
  "MCP",
  "pi",
];

export const OG_IMAGE = "/og-image.png";

export const APP_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://aiti.pw/#org",
      name: "aiti-ai",
      url: "https://aiti.pw/",
      logo: "https://aiti.pw/logo.svg",
      sameAs: [
        "https://github.com/aiti-ai",
        "https://github.com/aiti-ai/aiti-ai",
        "https://gitee.com/aiti-ai/aiti-ai",
        "https://github.com/aiti-ai/aiti-docs",
        "https://github.com/aiti-ai/aiti-videos",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      inLanguage: ["en", "zh-CN"],
      publisher: { "@id": "https://aiti.pw/#org" },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#webapp`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      browserRequirements: "Requires JavaScript and a modern browser",
      isAccessibleForFree: true,
      inLanguage: ["en", "zh-CN"],
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher: { "@id": "https://aiti.pw/#org" },
      sameAs: ["https://github.com/aiti-ai/aiti-ai", "https://aiti.pw/", "https://video.aiti.pw/"],
    },
  ],
};

export const ABOUT_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About this demo · Pi Web · aiti-ai demo",
  url: `${SITE_URL}/about/`,
  description: SITE_DESCRIPTION,
  inLanguage: ["en", "zh-CN"],
  isPartOf: { "@id": `${SITE_URL}/#website` },
  mainEntity: { "@id": `${SITE_URL}/#webapp` },
};
