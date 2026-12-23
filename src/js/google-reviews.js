const ENDPOINT = "/.netlify/functions/google-reviews";
const STORAGE_KEY = "cc-google-reviews-v1";
const STORAGE_TTL_MS = 30 * 60 * 1000;

const GOOGLE_ICON =
  '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>';

const CHECK_ICON =
  '<svg width="20" height="20" fill="#4285F4" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>';

function formatRating(rating) {
  const value = Number(rating);
  if (!Number.isFinite(value)) return "";
  return (Math.round(value * 10) / 10).toFixed(1);
}

function formatReviewCount(count) {
  const value = Number(count);
  if (!Number.isFinite(value)) return "";
  return String(Math.round(value));
}

function isUsableSnapshot(data) {
  if (!data || data.ok !== true) return false;
  const rating = Number(data.rating);
  const reviewCount = Number(data.reviewCount);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return false;
  if (!Number.isFinite(reviewCount) || reviewCount < 1) return false;
  return true;
}

function normalizeReviewAuthor(author) {
  return String(author || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeReviewPrefix(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 80);
}

function reviewKey(author, text) {
  return normalizeReviewAuthor(author) + "|" + normalizeReviewPrefix(text);
}

function rewriteReviewCopy(value, ratingLabel, countLabel) {
  if (!value || !/Google reviews/.test(value)) return value;
  if (/out of 5/.test(value)) {
    return value.replace(
      /\d+(?:\.\d+)?\s+out of 5\s*·\s*\d+\s+Google reviews/g,
      ratingLabel + " out of 5 · " + countLabel + " Google reviews"
    );
  }
  if (value.includes("·")) {
    return value.replace(
      /\d+(?:\.\d+)?\s*·\s*\d+\s+Google reviews/g,
      ratingLabel + " · " + countLabel + " Google reviews"
    );
  }
  return value.replace(/\d+\s+Google reviews/g, countLabel + " Google reviews");
}

function isBareRating(text) {
  return /^\s*\d(?:\.\d)?\s*$/.test(text || "");
}

function setElementText(element, next) {
  if (!element) return;
  if (element.childNodes.length === 1 && element.childNodes[0].nodeType === 3) {
    element.childNodes[0].nodeValue = next;
    return;
  }
  element.textContent = next;
}

function updateNearbyRating(textNode, ratingLabel) {
  const parent = textNode.parentElement;
  if (!parent) return;
  const block = parent.closest("p") || parent;
  const previous = block.previousElementSibling;
  if (previous && isBareRating(previous.textContent)) {
    setElementText(previous, ratingLabel);
  }
  const column = block.parentElement;
  const row = column && column.parentElement;
  if (!row) return;
  const first = row.firstElementChild;
  if (first && first !== column && isBareRating(first.textContent)) {
    setElementText(first, ratingLabel);
  }
}

function updateVisibleCopy(doc, ratingLabel, countLabel) {
  const root = doc.body || doc;
  const walker = doc.createTreeWalker(root, 4, null);
  const nodes = [];
  let node = walker.nextNode();
  while (node) {
    nodes.push(node);
    node = walker.nextNode();
  }
  nodes.forEach(function (textNode) {
    const parent = textNode.parentElement;
    if (parent && parent.closest("script, style, textarea, input")) return;
    const next = rewriteReviewCopy(textNode.nodeValue, ratingLabel, countLabel);
    if (next === textNode.nodeValue) return;
    textNode.nodeValue = next;
    updateNearbyRating(textNode, ratingLabel);
  });

  root.querySelectorAll("[data-google-rating]").forEach(function (element) {
    if (element.closest("script, style")) return;
    if (/Google reviews/.test(element.textContent || "")) return;
    if (isBareRating(element.textContent)) setElementText(element, ratingLabel);
  });

  root.querySelectorAll(".cc-stars[aria-label]").forEach(function (element) {
    const label = element.getAttribute("aria-label") || "";
    if (/^\d\.\d out of 5 stars$/.test(label)) {
      element.setAttribute("aria-label", ratingLabel + " out of 5 stars");
    }
  });
}

function updateStructuredData(doc, ratingLabel, countLabel) {
  doc.querySelectorAll('script[type="application/ld+json"]').forEach(function (script) {
    try {
      const data = JSON.parse(script.textContent || "");
      let changed = false;
      const visit = function (node) {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          node.forEach(visit);
          return;
        }
        if (node.aggregateRating && typeof node.aggregateRating === "object") {
          node.aggregateRating.ratingValue = ratingLabel;
          node.aggregateRating.reviewCount = countLabel;
          node.aggregateRating.ratingCount = countLabel;
          changed = true;
        }
        if (node["@graph"]) visit(node["@graph"]);
      };
      visit(data);
      if (changed) script.textContent = JSON.stringify(data);
    } catch (err) {
      // Leave the static baseline in place.
    }
  });
}

function rememberReview(keys, prefixes, author, text) {
  const prefix = normalizeReviewPrefix(text);
  if (!prefix) return;
  prefixes.add(prefix);
  keys.add(reviewKey(author, text));
}

function collectExistingReviews(grid) {
  const keys = new Set();
  const prefixes = new Set();
  grid.querySelectorAll("[data-review-text]").forEach(function (card) {
    rememberReview(
      keys,
      prefixes,
      card.getAttribute("data-review-author") || "",
      card.getAttribute("data-review-text") || ""
    );
  });
  grid.querySelectorAll("p").forEach(function (paragraph) {
    const style = paragraph.getAttribute("style") || "";
    const italic = style.includes("italic") || paragraph.classList.contains("cc-review-quote");
    if (!italic) return;
    const quote = (paragraph.textContent || "").replace(/^["“\s]+|["”\s]+$/g, "");
    const card = paragraph.closest("[data-review-author], article, .cc-google-review-card, div");
    let author = card ? card.getAttribute("data-review-author") || "" : "";
    if (!author && card) {
      card.querySelectorAll("p").forEach(function (node) {
        const nodeStyle = node.getAttribute("style") || "";
        if (/font-weight:\s*600/.test(nodeStyle) || node.classList.contains("cc-review-name")) {
          author = author || (node.textContent || "").trim();
        }
      });
    }
    rememberReview(keys, prefixes, author, quote);
  });
  return { keys: keys, prefixes: prefixes };
}

function isPublicReview(review) {
  const rating = Number(review && review.rating);
  if (!Number.isFinite(rating) || rating < 4 || rating > 5) return false;
  if (!normalizeReviewAuthor(review.author)) return false;
  if (!normalizeReviewPrefix(review.text)) return false;
  return true;
}

function isDuplicateReview(review, seen) {
  const prefix = normalizeReviewPrefix(review.text);
  if (!prefix) return true;
  if (seen.keys.has(reviewKey(review.author, review.text))) return true;
  if (prefix.length >= 40 && seen.prefixes.has(prefix)) return true;
  return false;
}

function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const letters = ((parts[0] || "").charAt(0) + (parts[1] || "").charAt(0)).toUpperCase();
  return letters || "CC";
}

function safeUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.toString();
  } catch (err) {
    return "";
  }
}

function createReviewCard(doc, review) {
  const rating = Math.max(4, Math.min(5, Math.round(Number(review.rating))));
  const card = doc.createElement("article");
  card.className = "cc-google-review-card";
  card.setAttribute("data-review-author", review.author);
  card.setAttribute("data-review-text", review.text);

  const head = doc.createElement("div");
  head.className = "cc-review-head";

  const badge = doc.createElement("span");
  badge.className = "cc-review-badge";
  const icon = doc.createElement("span");
  icon.className = "cc-review-google-icon";
  icon.innerHTML = GOOGLE_ICON;
  badge.appendChild(icon);
  badge.appendChild(doc.createTextNode(review.tag || "Google Review"));

  const stars = doc.createElement("div");
  stars.className = "cc-stars";
  stars.setAttribute("role", "img");
  stars.setAttribute("aria-label", rating + " out of 5");
  const filled = doc.createElement("span");
  filled.textContent = "★★★★★".slice(0, rating);
  stars.appendChild(filled);
  if (rating < 5) {
    const empty = doc.createElement("span");
    empty.className = "cc-star-empty";
    empty.textContent = "★★★★★".slice(rating);
    stars.appendChild(empty);
  }
  const starLabel = doc.createElement("span");
  starLabel.className = "cc-star-label";
  starLabel.textContent = rating + " out of 5";

  const starGroup = doc.createElement("div");
  starGroup.className = "cc-review-stars";
  starGroup.appendChild(stars);
  starGroup.appendChild(starLabel);
  head.appendChild(badge);
  head.appendChild(starGroup);

  const quote = doc.createElement("p");
  quote.className = "cc-review-quote";
  quote.textContent = "“" + review.text + "”";

  const foot = doc.createElement("div");
  foot.className = "cc-review-foot";
  const avatar = doc.createElement("div");
  avatar.className = "cc-review-avatar";
  avatar.textContent = initials(review.author);
  const who = doc.createElement("div");
  const name = doc.createElement("p");
  name.className = "cc-review-name";
  name.textContent = review.author;
  const meta = doc.createElement("p");
  meta.className = "cc-review-meta";
  meta.textContent = review.relativeTime || "Google Review";
  who.appendChild(name);
  who.appendChild(meta);

  const mark = doc.createElement(safeUrl(review.googleMapsUri) ? "a" : "span");
  mark.className = "cc-review-check";
  mark.innerHTML = CHECK_ICON;
  if (mark.tagName === "A") {
    mark.href = safeUrl(review.googleMapsUri);
    mark.target = "_blank";
    mark.rel = "noopener noreferrer";
    mark.setAttribute("aria-label", "View this review on Google");
  }

  foot.appendChild(avatar);
  foot.appendChild(who);
  foot.appendChild(mark);
  card.appendChild(head);
  card.appendChild(quote);
  card.appendChild(foot);
  return card;
}

function mergeReviewCards(doc, data) {
  const grid = doc.querySelector("[data-google-review-grid]");
  if (!grid || grid.getAttribute("data-live-reviews-applied") === "true") return;
  const incoming = Array.isArray(data.reviews) ? data.reviews : [];
  const seen = collectExistingReviews(grid);
  const fresh = [];
  incoming.forEach(function (review) {
    if (!isPublicReview(review) || isDuplicateReview(review, seen)) return;
    fresh.push(review);
    rememberReview(seen.keys, seen.prefixes, review.author, review.text);
  });
  for (let index = fresh.length - 1; index >= 0; index -= 1) {
    grid.insertBefore(createReviewCard(doc, fresh[index]), grid.firstChild);
  }
  grid.setAttribute("data-live-reviews-applied", "true");
}

function onReviewsPage(pathname) {
  const path = String(pathname || "/").replace(/\/+$/, "") || "/";
  return path === "/reviews";
}

function applyLiveGoogleReviews(doc, data, pathname) {
  if (!doc || !isUsableSnapshot(data)) return false;
  const ratingLabel = formatRating(data.rating);
  const countLabel = formatReviewCount(data.reviewCount);
  if (!ratingLabel || !countLabel) return false;
  updateVisibleCopy(doc, ratingLabel, countLabel);
  updateStructuredData(doc, ratingLabel, countLabel);
  if (onReviewsPage(pathname)) mergeReviewCards(doc, data);
  return true;
}

function readCachedSnapshot(storage, now) {
  try {
    if (!storage) return null;
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.storedAt !== "number") return null;
    if (now - parsed.storedAt > STORAGE_TTL_MS) return null;
    if (!isUsableSnapshot(parsed.data)) return null;
    return parsed.data;
  } catch (err) {
    return null;
  }
}

function writeCachedSnapshot(storage, data, now) {
  if (!storage || !isUsableSnapshot(data)) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ storedAt: now, data: data }));
  } catch (err) {
    // A full session store still leaves the static baseline visible.
  }
}

async function fetchGoogleReviews(fetchImpl, storage, now) {
  const cached = readCachedSnapshot(storage, now);
  if (cached) return cached;
  try {
    const request = {
      headers: { Accept: "application/json" },
    };
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      request.signal = AbortSignal.timeout(8000);
    }
    const response = await fetchImpl(ENDPOINT, request);
    if (!response || !response.ok) return null;
    const data = await response.json();
    if (!isUsableSnapshot(data)) return null;
    writeCachedSnapshot(storage, data, now);
    return data;
  } catch (err) {
    return null;
  }
}

function initLiveGoogleReviews(options) {
  const settings = options || {};
  const doc = settings.document || (typeof document !== "undefined" ? document : null);
  if (!doc) return;
  const run = function () {
    const storage =
      settings.storage || (typeof sessionStorage !== "undefined" ? sessionStorage : null);
    const fetchImpl = settings.fetch || fetch;
    const now = typeof settings.now === "number" ? settings.now : Date.now();
    fetchGoogleReviews(fetchImpl, storage, now)
      .then(function (data) {
        if (!data) return;
        const pathname =
          settings.pathname || (typeof location !== "undefined" ? location.pathname : "/");
        applyLiveGoogleReviews(doc, data, pathname);
      })
      .catch(function () {
        // Static 322-review baseline stays in place.
      });
  };
  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
}

initLiveGoogleReviews();

export {
  STORAGE_TTL_MS,
  formatRating,
  formatReviewCount,
  isUsableSnapshot,
  normalizeReviewAuthor,
  normalizeReviewPrefix,
  reviewKey,
  rewriteReviewCopy,
  applyLiveGoogleReviews,
  readCachedSnapshot,
  writeCachedSnapshot,
  fetchGoogleReviews,
  initLiveGoogleReviews,
};
