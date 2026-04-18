const STORAGE_SERVICES_KEY = "adela_services";
const PRICE_PERIOD_LABELS = {
  service: "for full service",
  hour: "per hour",
  day: "per day",
  week: "per week",
  month: "per month",
  year: "per year",
  fixed: "for full service",
  hourly: "per hour",
};

const searchBar = document.getElementById("search-bar");
const submitBtn = document.getElementById("submit-btn");
const registerBtn = document.getElementById("register-btn");
const sellerBtn = document.getElementById("seller-btn");
const notificationsBtn = document.getElementById("notifications-btn");
const aboutBtn = document.getElementById("about-btn");
const searchHint = document.getElementById("search-hint");
const homeServiceList = document.getElementById("home-service-list");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

function readArrayFromStorage(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(`Could not parse ${storageKey}`, error);
    return [];
  }
}

function normalizePricePeriod(rawValue) {
  if (rawValue === "fixed") {
    return "service";
  }

  if (rawValue === "hourly") {
    return "hour";
  }

  const normalized = normalizeText(rawValue);
  return PRICE_PERIOD_LABELS[normalized] ? normalized : "service";
}

function formatPriceDisplay(service) {
  const numericValue = Number(service.price);
  const formattedPrice = Number.isFinite(numericValue) ? `$${numericValue.toFixed(2)}` : "$0.00";
  const normalizedPeriod = normalizePricePeriod(service.pricePeriod || service.priceModel);
  const suffix = PRICE_PERIOD_LABELS[normalizedPeriod] || PRICE_PERIOD_LABELS.service;
  return `${formattedPrice} ${suffix}`;
}

function getRatingStats(service) {
  const ratings = Array.isArray(service.ratings) ? service.ratings : [];
  const stars = ratings
    .map((rating) => Number(rating.stars))
    .filter((value) => Number.isFinite(value) && value >= 1 && value <= 5);

  if (stars.length === 0) {
    return { average: 0, count: 0 };
  }

  const average = stars.reduce((sum, value) => sum + value, 0) / stars.length;
  return { average, count: stars.length };
}

function renderStars(value) {
  const rounded = Math.round(value);
  const filled = "&#9733;".repeat(Math.max(0, Math.min(5, rounded)));
  const empty = "&#9734;".repeat(Math.max(0, 5 - rounded));
  return `${filled}${empty}`;
}

function setSearchHint(message, isInfo = false) {
  if (!searchHint) {
    return;
  }

  searchHint.textContent = message;
  searchHint.classList.toggle("is-info", isInfo);
}

function getFeaturedServices() {
  const services = readArrayFromStorage(STORAGE_SERVICES_KEY);

  return services
    .map((service) => {
      const ratingStats = getRatingStats(service);
      const weightedScore = ratingStats.average * Math.log2(ratingStats.count + 1);
      return {
        service,
        ratingStats,
        weightedScore,
      };
    })
    .filter((entry) => entry.ratingStats.count > 0)
    .sort((left, right) => {
      if (left.weightedScore !== right.weightedScore) {
        return right.weightedScore - left.weightedScore;
      }

      if (left.ratingStats.count !== right.ratingStats.count) {
        return right.ratingStats.count - left.ratingStats.count;
      }

      return right.ratingStats.average - left.ratingStats.average;
    })
    .slice(0, 8);
}

function renderFeaturedServices() {
  if (!homeServiceList) {
    return;
  }

  const featuredServices = getFeaturedServices();
  if (featuredServices.length === 0) {
    homeServiceList.innerHTML =
      "<p class=\"home-empty\">No completed ratings yet. Finish a booking and leave ratings to unlock featured services here.</p>";
    return;
  }

  homeServiceList.innerHTML = featuredServices
    .map((entry) => {
      const service = entry.service;
      const ratingText = `${renderStars(entry.ratingStats.average)} ${entry.ratingStats.average.toFixed(1)}/5 (${entry.ratingStats.count})`;
      const locationText = `${service.city || "City not set"}, ${service.country || "Country not set"}`;
      const detailsUrl = `service.html?serviceId=${encodeURIComponent(service.id || "")}`;

      return `
        <article class="home-service-card">
          <h3>${escapeHtml(service.title || "Untitled Service")}</h3>
          <p class="home-service-meta">${escapeHtml(service.category || "Other")} | ${escapeHtml(formatPriceDisplay(service))}</p>
          <p class="home-service-meta">Location: ${escapeHtml(locationText)}</p>
          <p class="home-service-rating">${ratingText}</p>
          <p class="home-service-desc">${escapeHtml(service.description || "")}</p>
          <a class="service-link" href="${detailsUrl}">Book & Chat</a>
        </article>
      `;
    })
    .join("");
}

function goToSearchPage() {
  const query = searchBar?.value.trim() || "";
  if (!query) {
    setSearchHint("Please type a service you want to search first.");
    return;
  }

  setSearchHint("Opening location-based search...", true);
  window.location.href = `search/search.html?q=${encodeURIComponent(query)}`;
}

if (submitBtn) {
  submitBtn.addEventListener("click", goToSearchPage);
}

if (searchBar) {
  searchBar.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      goToSearchPage();
    }
  });
}

if (registerBtn) {
  registerBtn.addEventListener("click", () => {
    window.location.href = "register-service/register_service.html";
  });
}

if (sellerBtn) {
  sellerBtn.addEventListener("click", () => {
    window.location.href = "seller/seller.html";
  });
}

if (notificationsBtn) {
  notificationsBtn.addEventListener("click", () => {
    window.location.href = "notifications/notifications.html";
  });
}

if (aboutBtn) {
  aboutBtn.addEventListener("click", () => {
    window.location.href = "about/about.html";
  });
}

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_SERVICES_KEY) {
    renderFeaturedServices();
  }
});

renderFeaturedServices();
