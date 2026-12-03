const PLACE_ID = "ChIJaZ_a8wW1tkARS4Pvg8BcrSw";
const PLACES_URL = `https://places.googleapis.com/v1/places/${PLACE_ID}`;
const FIELD_MASK = "rating,userRatingCount,reviews";
const SUCCESS_CACHE =
  "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400";

function readPlacesApiKey() {
  const fromProcess = process.env && process.env.GOOGLE_PLACES_API_KEY;
  if (typeof fromProcess === "string" && fromProcess.trim()) {
    return fromProcess.trim();
  }
  if (
    typeof Netlify !== "undefined" &&
    Netlify.env &&
    typeof Netlify.env.get === "function"
  ) {
    const fromNetlify = Netlify.env.get("GOOGLE_PLACES_API_KEY");
    if (typeof fromNetlify === "string" && fromNetlify.trim()) {
      return fromNetlify.trim();
    }
  }
  return "";
}

function cleanText(value, max) {
  return String(value || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.toString();
  } catch (err) {
    return "";
  }
}

function reviewText(review) {
  if (!review || typeof review !== "object") return "";
  const original =
    review.originalText && typeof review.originalText === "object"
      ? review.originalText.text
      : "";
  if (original) return cleanText(original, 2000);
  if (review.text && typeof review.text === "object") {
    return cleanText(review.text.text, 2000);
  }
  if (typeof review.text === "string") return cleanText(review.text, 2000);
  return "";
}

function publishTimeValue(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return "";
  return new Date(parsed).toISOString();
}

function normalizeReview(review) {
  const rating = Number(review && review.rating);
  if (!Number.isFinite(rating) || rating < 4 || rating > 5) return null;
  const authorSource =
    review.authorAttribution && typeof review.authorAttribution === "object"
      ? review.authorAttribution
      : {};
  const author = cleanText(
    authorSource.displayName || review.author_name || review.author || "",
    120
  );
  const text = reviewText(review);
  const relativeTime = cleanText(
    review.relativePublishTimeDescription ||
      review.relative_time_description ||
      "",
    80
  );
  const publishTime = publishTimeValue(
    review.publishTime || review.publish_time || ""
  );
  const normalized = {
    author,
    rating,
    text,
    relativeTime,
    publishTime,
  };
  const googleMapsUri = cleanUrl(review.googleMapsUri || review.google_maps_uri);
  const authorUri = cleanUrl(authorSource.uri || review.author_url);
  if (googleMapsUri) normalized.googleMapsUri = googleMapsUri;
  if (authorUri) normalized.authorUri = authorUri;
  return normalized;
}

function sortNewestFirst(reviews) {
  return reviews.sort((a, b) => {
    const aTime = Date.parse(a.publishTime || "") || 0;
    const bTime = Date.parse(b.publishTime || "") || 0;
    return bTime - aTime;
  });
}

function buildReviewPayload(place, now) {
  if (!place || typeof place !== "object") return null;
  const rating = Number(place.rating);
  const reviewCount = Number(place.userRatingCount);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return null;
  if (!Number.isFinite(reviewCount) || reviewCount < 1) return null;
  const source = Array.isArray(place.reviews) ? place.reviews : [];
  const reviews = sortNewestFirst(
    source.map(normalizeReview).filter(Boolean)
  );
  const stamp = now instanceof Date ? now : new Date();
  return {
    ok: true,
    rating: Math.round(rating * 10) / 10,
    reviewCount: Math.round(reviewCount),
    reviews,
    updatedAt: stamp.toISOString(),
  };
}

function jsonResponse(body, cacheControl) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheControl,
    },
  });
}

function fallbackResponse() {
  return jsonResponse({ ok: false }, "no-store");
}

async function handler(req) {
  try {
    if (!req || req.method !== "GET") return fallbackResponse();
    const apiKey = readPlacesApiKey();
    if (!apiKey) return fallbackResponse();

    const response = await fetch(PLACES_URL, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return fallbackResponse();

    const place = await response.json();
    const payload = buildReviewPayload(place, new Date());
    if (!payload) return fallbackResponse();
    return jsonResponse(payload, SUCCESS_CACHE);
  } catch (err) {
    return fallbackResponse();
  }
}

export {
  PLACE_ID,
  PLACES_URL,
  FIELD_MASK,
  SUCCESS_CACHE,
  readPlacesApiKey,
  buildReviewPayload,
  normalizeReview,
};
export default handler;
