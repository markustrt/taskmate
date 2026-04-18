const STORAGE_SERVICES_KEY = "adela_services";
const STORAGE_LOCATION_KEY = "adela_user_location";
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

const params = new URLSearchParams(window.location.search);
const rawQuery = params.get("q") || "";
const searchQuery = rawQuery.trim();

const queryText = document.getElementById("query-text");
const locationForm = document.getElementById("location-form");
const searchCountryInput = document.getElementById("search-country");
const searchCityInput = document.getElementById("search-city");
const locationStatus = document.getElementById("location-status");
const resultsList = document.getElementById("results-list");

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

function getServices() {
  return readArrayFromStorage(STORAGE_SERVICES_KEY);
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

function setStatus(message, type) {
  if (!locationStatus) {
    return;
  }

  locationStatus.textContent = message;
  locationStatus.className = "status";

  if (type === "error") {
    locationStatus.classList.add("is-error");
  }

  if (type === "success") {
    locationStatus.classList.add("is-success");
  }
}

function populateCountries(selectElement) {
  if (!selectElement) {
    return;
  }

  const countries = Array.isArray(window.ADELA_COUNTRIES) ? window.ADELA_COUNTRIES : [];
  if (countries.length === 0) {
    return;
  }

  selectElement.insertAdjacentHTML(
    "beforeend",
    countries.map((country) => `<option value="${escapeHtml(country)}">${escapeHtml(country)}</option>`).join("")
  );
}

function saveUserLocation(country, city) {
  localStorage.setItem(
    STORAGE_LOCATION_KEY,
    JSON.stringify({
      country,
      city,
      updatedAt: new Date().toISOString(),
    })
  );
}

function loadUserLocation() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_LOCATION_KEY) || "{}");
    if (parsed && typeof parsed === "object") {
      return parsed;
    }
  } catch (error) {
    console.error("Could not parse stored user location", error);
  }

  return {};
}

function matchesQuery(service, query) {
  if (!query) {
    return true;
  }

  const normalizedQuery = normalizeText(query);
  const searchableText = [
    service.title,
    service.category,
    service.description,
    service.city,
    service.country,
  ]
    .map((value) => normalizeText(value))
    .join(" ");

  return searchableText.includes(normalizedQuery);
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

function computeDistanceRank(service, location) {
  const userCountry = normalizeText(location.country);
  const userCity = normalizeText(location.city);
  const serviceCountry = normalizeText(service.country);
  const serviceCity = normalizeText(service.city);

  if (userCountry && serviceCountry && userCountry === serviceCountry && userCity && serviceCity && userCity === serviceCity) {
    return 0;
  }

  if (userCountry && serviceCountry && userCountry === serviceCountry) {
    return 1;
  }

  return 2;
}

function getDistanceLabel(distanceRank) {
  if (distanceRank === 0) {
    return "Closest: same city";
  }

  if (distanceRank === 1) {
    return "Close: same country";
  }

  return "International match";
}

function renderStars(value) {
  const rounded = Math.round(value);
  const filled = "&#9733;".repeat(Math.max(0, Math.min(5, rounded)));
  const empty = "&#9734;".repeat(Math.max(0, 5 - rounded));
  return `${filled}${empty}`;
}

function getRankingScore(ratingStats) {
  if (ratingStats.count === 0) {
    return 0;
  }

  return ratingStats.average * Math.log2(ratingStats.count + 1);
}

function renderResults(location) {
  if (!resultsList) {
    return;
  }

  const allServices = getServices();
  const matchedServices = allServices.filter((service) => matchesQuery(service, searchQuery));

  if (matchedServices.length === 0) {
    resultsList.innerHTML = "<p class=\"empty\">No services matched your search.</p>";
    return;
  }

  const ranked = matchedServices
    .map((service) => {
      const ratingStats = getRatingStats(service);
      const distanceRank = computeDistanceRank(service, location);

      return {
        service,
        ratingStats,
        distanceRank,
        rankingScore: getRankingScore(ratingStats),
      };
    })
    .sort((left, right) => {
      if (left.distanceRank !== right.distanceRank) {
        return left.distanceRank - right.distanceRank;
      }

      if (left.rankingScore !== right.rankingScore) {
        return right.rankingScore - left.rankingScore;
      }

      if (left.ratingStats.count !== right.ratingStats.count) {
        return right.ratingStats.count - left.ratingStats.count;
      }

      const leftCreatedAt = new Date(left.service.createdAt || 0).getTime();
      const rightCreatedAt = new Date(right.service.createdAt || 0).getTime();
      return rightCreatedAt - leftCreatedAt;
    });

  resultsList.innerHTML = ranked
    .map((entry) => {
      const service = entry.service;
      const locationLabel = `${service.city || "City not set"}, ${service.country || "Country not set"}`;
      const ratingLabel =
        entry.ratingStats.count === 0
          ? "Not rated yet"
          : `${renderStars(entry.ratingStats.average)} ${entry.ratingStats.average.toFixed(1)}/5 (${entry.ratingStats.count})`;

      return `
        <article class="result-card">
          <span class="proximity-badge">${escapeHtml(getDistanceLabel(entry.distanceRank))}</span>
          <h3>${escapeHtml(service.title || "Untitled Service")}</h3>
          <p class="result-meta">${escapeHtml(service.category || "Other")} | ${escapeHtml(formatPriceDisplay(service))}</p>
          <p class="result-meta">Location: ${escapeHtml(locationLabel)}</p>
          <p class="result-meta">Rating: ${ratingLabel}</p>
          <p class="result-meta">${escapeHtml(service.description || "")}</p>
          <a class="open-link" href="../service.html?serviceId=${encodeURIComponent(service.id || "")}">Book & Chat</a>
        </article>
      `;
    })
    .join("");
}

populateCountries(searchCountryInput);

if (queryText) {
  queryText.textContent = searchQuery || "all services";
}

const savedLocation = loadUserLocation();
if (searchCountryInput && savedLocation.country) {
  searchCountryInput.value = savedLocation.country;
}

if (searchCityInput && savedLocation.city) {
  searchCityInput.value = savedLocation.city;
}

if (locationForm) {
  locationForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const country = locationForm.elements.namedItem("searchCountry")?.value.trim() || "";
    const city = locationForm.elements.namedItem("searchCity")?.value.trim() || "";

    if (!country || !city) {
      setStatus("Please provide both country and city first.", "error");
      return;
    }

    saveUserLocation(country, city);
    renderResults({ country, city });
    setStatus("Showing closest matching services based on your location.", "success");
  });
}

if (savedLocation.country && savedLocation.city) {
  setStatus("Saved location loaded. Confirm it and click \"Find Closest Services\".", "success");
}

resultsList.innerHTML = "<p class=\"empty\">Add your location above to see closest matches.</p>";
