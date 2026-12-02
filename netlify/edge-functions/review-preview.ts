import type { Config } from "@netlify/edge-functions";

// Keep this in sync with the /review rules in _redirects.
const GOOGLE_REVIEW_URL =
  "https://search.google.com/local/writereview?placeid=ChIJaZ_a8wW1tkARS4Pvg8BcrSw";

const PREVIEW_AGENTS = [
  "facebookexternalhit",
  "facebot",
  "twitterbot",
  "applebot",
  "slackbot",
  "whatsapp",
  "telegrambot",
  "linkedinbot",
  "discordbot",
  "pinterest",
  "skypeuripreview",
  "iframely",
  "embedly",
  "redditbot",
  "vkshare",
  "quora link preview",
  "bitlybot",
  "snapchat",
];

function isPreviewAgent(userAgent: string): boolean {
  const agent = userAgent.toLowerCase();
  return PREVIEW_AGENTS.some((name) => agent.includes(name));
}

export default async (req: Request) => {
  if (!isPreviewAgent(req.headers.get("user-agent") ?? "")) {
    return;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>How'd we do? | Crazy Comfort Heating &amp; Cooling</title>
  <meta name="robots" content="noindex, nofollow">
  <meta name="description" content="Tell us about your visit. Crazy Comfort Heating &amp; Cooling serves Katy, Fulshear, and West Houston.">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/brand/favicon-32.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/images/brand/apple-touch-icon.png">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Crazy Comfort Heating &amp; Cooling">
  <meta property="og:title" content="How'd we do? | Crazy Comfort Heating &amp; Cooling">
  <meta property="og:description" content="Tell us about your visit. Crazy Comfort Heating &amp; Cooling serves Katy, Fulshear, and West Houston.">
  <meta property="og:url" content="https://crazycomfort.com/review">
  <meta property="og:image" content="https://crazycomfort.com/assets/images/brand/og-share.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Crazy Comfort Heating &amp; Cooling">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="How'd we do? | Crazy Comfort Heating &amp; Cooling">
  <meta name="twitter:description" content="Tell us about your visit. Crazy Comfort Heating &amp; Cooling serves Katy, Fulshear, and West Houston.">
  <meta name="twitter:image" content="https://crazycomfort.com/assets/images/brand/og-share.png">
</head>
<body>
  <p><a href="${GOOGLE_REVIEW_URL}">Leave a review for Crazy Comfort Heating &amp; Cooling</a></p>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
};

export const config: Config = {
  path: ["/review", "/review/"],
  method: ["GET", "HEAD"],
  onError: "bypass",
};
