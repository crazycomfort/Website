import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import esbuild from "esbuild";
import { parseHTML } from "linkedom";
import handler, {
  FIELD_MASK,
  PLACES_URL,
  SUCCESS_CACHE,
  buildReviewPayload,
  readPlacesApiKey,
} from "../netlify/functions/google-reviews.js";

const JACK_QUOTE =
  "Excellent service friendly and knowledgeable people, I am a repeat and satisfied customer. Reliable quality work.";
const HANDS_DOWN =
  "Hands down the best HVAC company I've dealt with. Completely transparent, broke down every aspect of repairs.";

function review(overrides) {
  return {
    rating: 5,
    publishTime: "2026-06-01T00:00:00Z",
    relativePublishTimeDescription: "a month ago",
    authorAttribution: { displayName: "Sample Person", uri: "https://maps.google.com/contrib/1" },
    originalText: { text: "A friendly visit and careful work." },
    text: { text: "Translated visit." },
    googleMapsUri: "https://maps.google.com/reviews/1",
    ...overrides,
  };
}

const place = {
  rating: 4.94,
  userRatingCount: 22,
  reviews: [
    review({
      rating: 1,
      authorAttribution: { displayName: "One Star" },
      originalText: { text: "One star should never be published." },
      publishTime: "2026-12-01T00:00:00Z",
    }),
    review({
      rating: 2,
      authorAttribution: { displayName: "Two Star" },
      originalText: { text: "Two stars should never be published." },
      publishTime: "2026-11-01T00:00:00Z",
    }),
    review({
      rating: 3,
      authorAttribution: { displayName: "Three Star" },
      originalText: { text: "Three stars should never be published." },
      publishTime: "2026-10-01T00:00:00Z",
    }),
    review({
      rating: 3.9,
      authorAttribution: { displayName: "Almost Four" },
      originalText: { text: "Three point nine is still below four." },
      publishTime: "2026-09-15T00:00:00Z",
    }),
    review({
      rating: 6,
      authorAttribution: { displayName: "Impossible" },
      originalText: { text: "Six is not a Google star rating." },
    }),
    review({
      rating: 4,
      publishTime: "2026-01-02T00:00:00Z",
      relativePublishTimeDescription: "11 months ago",
      authorAttribution: {
        displayName: "Four Star",
        uri: "https://maps.google.com/contrib/four",
      },
      originalText: { text: "Original four star wording." },
      text: { text: "Translated four star wording." },
      googleMapsUri: "https://maps.google.com/reviews/four",
    }),
    review({
      rating: 5,
      publishTime: "2026-11-20T15:04:00Z",
      relativePublishTimeDescription: "2 weeks ago",
      authorAttribution: { displayName: "Jack Philley" },
      originalText: { text: JACK_QUOTE },
      text: { text: "A shorter translation." },
    }),
    review({
      rating: 5,
      publishTime: "2026-06-15T00:00:00Z",
      authorAttribution: { displayName: "Mid Year" },
      originalText: null,
      text: { text: "Only the translated text is present." },
      googleMapsUri: "javascript:alert(1)",
    }),
  ],
};

const payload = buildReviewPayload(place, new Date("2026-12-03T20:00:00.000Z"));
assert.equal(payload.ok, true);
assert.equal(payload.rating, 4.9);
assert.equal(payload.reviewCount, 22);
assert.equal(payload.updatedAt, "2026-12-03T20:00:00.000Z");
assert.deepEqual(
  payload.reviews.map((item) => item.author),
  ["Jack Philley", "Mid Year", "Four Star"]
);
assert.equal(payload.reviews[0].text, JACK_QUOTE);
assert.equal(payload.reviews[2].text, "Original four star wording.");
assert.equal(payload.reviews[1].text, "Only the translated text is present.");
assert.equal(payload.reviews[2].rating, 4);
assert.equal(payload.reviews[2].googleMapsUri, "https://maps.google.com/reviews/four");
assert.equal(payload.reviews[2].authorUri, "https://maps.google.com/contrib/four");
assert.equal(payload.reviews[2].relativeTime, "11 months ago");
assert.equal(payload.reviews[2].publishTime, "2026-01-02T00:00:00.000Z");
assert.equal(payload.reviews[1].googleMapsUri, undefined);
assert.equal(JSON.stringify(payload).includes("One star"), false);
assert.equal(JSON.stringify(payload).includes("Two stars"), false);
assert.equal(JSON.stringify(payload).includes("Three stars"), false);
assert.equal(JSON.stringify(payload).includes("Three point nine"), false);
assert.equal(JSON.stringify(payload).includes("javascript:"), false);
assert.equal(buildReviewPayload({ rating: 4.9 }), null);
assert.equal(buildReviewPayload({ rating: 0, userRatingCount: 22, reviews: [] }), null);

const previousKey = process.env.GOOGLE_PLACES_API_KEY;
const previousFetch = globalThis.fetch;

async function responseJson(response) {
  assert.equal(response.status, 200);
  return response.json();
}

delete process.env.GOOGLE_PLACES_API_KEY;
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls += 1;
  throw new Error("fetch should not run without an API key");
};
const missing = await responseJson(await handler(new Request("https://crazycomfort.com/.netlify/functions/google-reviews")));
assert.deepEqual(missing, { ok: false });
assert.equal(missing.ok, false);
assert.equal(fetchCalls, 0);
assert.equal(readPlacesApiKey(), "");
const missingCache = (await handler(new Request("https://crazycomfort.com/.netlify/functions/google-reviews"))).headers.get("cache-control");
assert.equal(missingCache, "no-store");

process.env.GOOGLE_PLACES_API_KEY = "test-places-key";
let seenRequest = null;
globalThis.fetch = async (url, options) => {
  seenRequest = { url, options };
  return new Response("nope", { status: 503 });
};
const googleDown = await responseJson(await handler(new Request("https://crazycomfort.com/.netlify/functions/google-reviews")));
assert.deepEqual(googleDown, { ok: false });
assert.equal(seenRequest.url, PLACES_URL);
assert.equal(seenRequest.options.method, "GET");
assert.equal(seenRequest.options.headers["X-Goog-Api-Key"], "test-places-key");
assert.equal(seenRequest.options.headers["X-Goog-FieldMask"], FIELD_MASK);
assert.equal(JSON.stringify(googleDown).includes("test-places-key"), false);

globalThis.fetch = async () => new Response("{not json", { status: 200 });
assert.deepEqual(await responseJson(await handler(new Request("https://crazycomfort.com/.netlify/functions/google-reviews"))), { ok: false });

globalThis.fetch = async () => {
  throw new Error("network down");
};
assert.deepEqual(await responseJson(await handler(new Request("https://crazycomfort.com/.netlify/functions/google-reviews"))), { ok: false });

globalThis.fetch = async () => Response.json(place);
const live = await handler(new Request("https://crazycomfort.com/.netlify/functions/google-reviews"));
assert.equal(live.status, 200);
assert.equal(live.headers.get("cache-control"), SUCCESS_CACHE);
assert.match(live.headers.get("content-type"), /application\/json/);
const liveBody = await live.json();
assert.equal(liveBody.ok, true);
assert.equal(liveBody.reviews.some((item) => item.rating < 4), false);
assert.equal(liveBody.reviews[0].author, "Jack Philley");
assert.equal(JSON.stringify(liveBody).includes("test-places-key"), false);

const posted = await responseJson(
  await handler(new Request("https://crazycomfort.com/.netlify/functions/google-reviews", { method: "POST" }))
);
assert.deepEqual(posted, { ok: false });

if (previousKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY;
else process.env.GOOGLE_PLACES_API_KEY = previousKey;
globalThis.fetch = previousFetch;

const built = await esbuild.build({
  absWorkingDir: path.resolve("."),
  entryPoints: ["src/js/google-reviews.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  write: false,
});
const outfile = path.join(mkdtempSync(path.join(tmpdir(), "cc-reviews-")), "google-reviews.mjs");
writeFileSync(outfile, built.outputFiles[0].text);
const client = await import(pathToFileURL(outfile).href);

assert.equal(client.rewriteReviewCopy(" 4.9 · 22 Google reviews", "4.8", "30"), " 4.8 · 30 Google reviews");
assert.equal(
  client.rewriteReviewCopy("4.9 out of 5 · 22 Google reviews", "4.8", "30"),
  "4.8 out of 5 · 30 Google reviews"
);
assert.equal(client.rewriteReviewCopy("22 Google reviews", "4.8", "30"), "30 Google reviews");
assert.equal(client.rewriteReviewCopy("5 out of 5", "4.8", "30"), "5 out of 5");
assert.equal(client.isUsableSnapshot({ ok: true, rating: "4.9", reviewCount: "22" }), true);
assert.equal(client.isUsableSnapshot({ ok: false, rating: 4.9, reviewCount: 22 }), false);
assert.equal(client.isUsableSnapshot({ ok: true, rating: 4.9, reviewCount: 0 }), false);
assert.equal(client.isUsableSnapshot({ ok: true, rating: 0, reviewCount: 22 }), false);
assert.equal(
  client.reviewKey("Jack Philley", JACK_QUOTE),
  client.reviewKey("  jack   philley ", JACK_QUOTE.replace("Excellent", "Excellent"))
);

const storage = new Map();
const memory = {
  getItem(key) {
    return storage.has(key) ? storage.get(key) : null;
  },
  setItem(key, value) {
    storage.set(key, value);
  },
};
const now = 1_700_000_000_000;
const snapshot = { ok: true, rating: 4.8, reviewCount: 30, reviews: [] };
assert.equal(client.readCachedSnapshot(memory, now), null);
client.writeCachedSnapshot(memory, { ok: false }, now);
assert.equal(storage.size, 0);
client.writeCachedSnapshot(memory, snapshot, now);
assert.deepEqual(client.readCachedSnapshot(memory, now + client.STORAGE_TTL_MS), snapshot);
assert.equal(client.readCachedSnapshot(memory, now + client.STORAGE_TTL_MS + 1), null);

let clientFetches = 0;
const fakeFetch = async () => {
  clientFetches += 1;
  return Response.json(snapshot);
};
assert.equal((await client.fetchGoogleReviews(fakeFetch, memory, now)).reviewCount, 30);
assert.equal(clientFetches, 0);
storage.clear();
assert.equal((await client.fetchGoogleReviews(fakeFetch, memory, now)).reviewCount, 30);
assert.equal(clientFetches, 1);
assert.equal((await client.fetchGoogleReviews(async () => Response.json({ ok: false }), memory, now + 10)).reviewCount, 30);
assert.equal(
  await client.fetchGoogleReviews(async () => {
    throw new Error("offline");
  }, { getItem() { return null; }, setItem() {} }, now),
  null
);
assert.equal(
  await client.fetchGoogleReviews(async () => new Response("no", { status: 503 }), { getItem() { return null; }, setItem() {} }, now),
  null
);

const { document } = parseHTML(`<!DOCTYPE html><html><head>
  <script type="application/ld+json">{
    "@context": "https://schema.org",
    "@graph": [{
      "@type": "LocalBusiness",
      "aggregateRating": {"@type": "AggregateRating", "ratingValue": "4.9", "reviewCount": "22", "ratingCount": "22"}
    }]
  }</script>
</head><body>
  <a class="cc-rating" data-google-rating data-google-review-count href="/reviews"><span class="cc-stars">★</span> 4.9 · 22 Google reviews</a>
  <section>
    <div>
      <span data-google-rating>4.9</span>
      <div>
        <div class="cc-stars" aria-label="4.9 out of 5 stars">★★★★★</div>
        <p>4.9 out of 5 · 22 Google reviews</p>
      </div>
    </div>
  </section>
  <div>
    <p>4.9</p>
    <p><a href="/reviews">22 Google reviews</a></p>
  </div>
  <div class="cc-stars" aria-label="5 out of 5 stars">★★★★★</div>
  <div data-google-review-grid>
    <article class="cc-google-review-card" data-review-author="Jack Philley" data-review-text="${JACK_QUOTE}">
      <p class="cc-review-quote">"${JACK_QUOTE}"</p>
      <p class="cc-review-name">Jack Philley</p>
    </article>
    <div data-review-text="${HANDS_DOWN}">
      <p style="font-style: italic;">"${HANDS_DOWN}"</p>
    </div>
  </div>
</body></html>`);

const applied = client.applyLiveGoogleReviews(document, {
  ok: true,
  rating: 4.8,
  reviewCount: 30,
  reviews: [
    {
      author: "Newest Neighbor",
      rating: 5,
      text: "The newest five star visit was careful, photo documented, and easy to follow.",
      relativeTime: "a day ago",
      publishTime: "2026-12-01T00:00:00.000Z",
      googleMapsUri: "https://maps.google.com/reviews/new",
    },
    {
      author: "Jack Philley",
      rating: 5,
      text: JACK_QUOTE,
      relativeTime: "2 weeks ago",
      publishTime: "2026-11-20T00:00:00.000Z",
    },
    {
      author: "Sam M.",
      rating: 5,
      text: HANDS_DOWN + " Thank yall so much!",
      relativeTime: "3 months ago",
    },
    {
      author: "Four Star Neighbor",
      rating: 4,
      text: "Solid four star repair with a clear price before the work started.",
      relativeTime: "4 months ago",
      publishTime: "2026-08-01T00:00:00.000Z",
    },
    { author: "Low One", rating: 1, text: "One star must stay off the website entirely." },
    { author: "Low Two", rating: 2, text: "Two stars must stay off the website entirely." },
    { author: "Low Three", rating: 3, text: "Three stars must stay off the website entirely." },
  ],
}, "/reviews/");
assert.equal(applied, true);
assert.match(document.querySelector(".cc-rating").textContent, /4\.8 · 30 Google reviews/);
assert.equal(document.querySelector(".cc-rating .cc-stars").textContent, "★");
assert.equal(document.querySelector("section span").textContent, "4.8");
assert.match(document.body.textContent, /4\.8 out of 5 · 30 Google reviews/);
const footerLink = document.querySelector("p a[href='/reviews'], p a[href=\"/reviews\"]");
assert.equal(footerLink.textContent, "30 Google reviews");
assert.equal(footerLink.parentElement.previousElementSibling.textContent, "4.8");
assert.equal(document.querySelector('[aria-label="4.8 out of 5 stars"]').getAttribute("aria-label"), "4.8 out of 5 stars");
assert.equal(document.querySelector('[aria-label="5 out of 5 stars"]').getAttribute("aria-label"), "5 out of 5 stars");

const schema = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
assert.equal(schema["@graph"][0].aggregateRating.ratingValue, "4.8");
assert.equal(schema["@graph"][0].aggregateRating.reviewCount, "30");
assert.equal(schema["@graph"][0].aggregateRating.ratingCount, "30");

const names = [...document.querySelectorAll("[data-google-review-grid] [data-review-author]")].map((card) =>
  card.getAttribute("data-review-author")
);
assert.deepEqual(names, ["Newest Neighbor", "Four Star Neighbor", "Jack Philley"]);
assert.equal(document.body.textContent.includes("One star must stay off"), false);
assert.equal(document.body.textContent.includes("Two stars must stay off"), false);
assert.equal(document.body.textContent.includes("Three stars must stay off"), false);
assert.equal(document.body.textContent.includes("5-star rated"), false);
const freshCards = [...document.querySelectorAll(".cc-google-review-card")].slice(0, 2);
freshCards.forEach((card) => {
  assert.equal(card.className.includes("cc-google-review-card"), true);
  assert.equal((card.getAttribute("style") || "").includes("#1a1a1a"), false);
  assert.equal((card.getAttribute("style") || "").toLowerCase().includes("black"), false);
});
const fourStar = [...document.querySelectorAll("[data-review-author]")].find((card) => card.getAttribute("data-review-author") === "Four Star Neighbor");
assert.equal(fourStar.querySelector(".cc-stars").getAttribute("aria-label"), "4 out of 5");
assert.equal(fourStar.querySelector(".cc-stars > span").textContent, "★★★★");
assert.equal(fourStar.querySelector(".cc-star-empty").textContent, "★");
assert.equal(document.querySelectorAll('[data-review-author="Jack Philley"]').length, 1);
assert.equal(document.querySelector('[data-google-review-grid]').getAttribute("data-live-reviews-applied"), "true");

const unchanged = document.body.innerHTML;
assert.equal(client.applyLiveGoogleReviews(document, { ok: false }, "/reviews/"), false);
assert.equal(document.body.innerHTML, unchanged);

console.log("google-reviews tests passed");
