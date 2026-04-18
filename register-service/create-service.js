const STORAGE_SERVICES_KEY = "adela_services";
const PLAN_SUGGESTED_PRICE = {
  Basic: "1",
  Standard: "5",
  Premium: "50",
};
const PRICE_PERIOD_LABELS = {
  service: "Price for full service (USD)",
  hour: "Price per hour (USD)",
  day: "Price per day (USD)",
  week: "Price per week (USD)",
  month: "Price per month (USD)",
  year: "Price per year (USD)",
  fixed: "Price for full service (USD)",
  hourly: "Price per hour (USD)",
};

const serviceForm = document.getElementById("service-form");
const serviceStatus = document.getElementById("service-status");
const serviceList = document.getElementById("service-list");
const selectedPlanText = document.getElementById("selected-plan");
const amountPaidText = document.getElementById("amount-paid");
const transactionIdText = document.getElementById("transaction-id");

const titleInput = document.getElementById("service-title");
const categoryInput = document.getElementById("category");
const priceModelInput = document.getElementById("price-model");
const priceInput = document.getElementById("price");
const priceLabel = document.getElementById("price-label");
const countryInput = document.getElementById("service-country");
const cityInput = document.getElementById("city");
const emailInput = document.getElementById("contact-email");
const phoneInput = document.getElementById("phone-number");
const descriptionInput = document.getElementById("description");

const params = new URLSearchParams(window.location.search);
const linkedPlan = params.get("plan") || "Not linked";
const linkedAmount = params.get("paid") || "Not linked";
const linkedTx = params.get("tx") || "Not linked";

if (selectedPlanText) {
  selectedPlanText.textContent = linkedPlan;
}

if (amountPaidText) {
  amountPaidText.textContent = linkedAmount;
}

if (transactionIdText) {
  transactionIdText.textContent = linkedTx;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function readArrayFromStorage(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(`Failed to read ${storageKey}`, error);
    return [];
  }
}

function saveArrayToStorage(storageKey, value) {
  localStorage.setItem(storageKey, JSON.stringify(value));
}

function normalizePricePeriod(rawValue) {
  if (rawValue === "fixed") {
    return "service";
  }

  if (rawValue === "hourly") {
    return "hour";
  }

  const normalized = String(rawValue || "").trim().toLowerCase();
  if (PRICE_PERIOD_LABELS[normalized]) {
    return normalized;
  }

  return "service";
}

function formatPriceDisplay(service) {
  const numericValue = Number(service.price);
  const formattedPrice = Number.isFinite(numericValue) ? `$${numericValue.toFixed(2)}` : "$0.00";
  const period = normalizePricePeriod(service.pricePeriod || service.priceModel);

  if (period === "service") {
    return `${formattedPrice} for full service`;
  }

  return `${formattedPrice} per ${period}`;
}

function getRatingSummary(service) {
  const ratings = Array.isArray(service.ratings) ? service.ratings : [];
  if (ratings.length === 0) {
    return "Not rated yet";
  }

  const stars = ratings
    .map((rating) => Number(rating.stars))
    .filter((value) => Number.isFinite(value) && value >= 1 && value <= 5);

  if (stars.length === 0) {
    return "Not rated yet";
  }

  const average = stars.reduce((sum, value) => sum + value, 0) / stars.length;
  const rounded = average.toFixed(1);
  return `${rounded}/5 (${stars.length} rating${stars.length === 1 ? "" : "s"})`;
}

function populateCountrySelect(selectElement) {
  if (!selectElement) {
    return;
  }

  const countries = Array.isArray(window.ADELA_COUNTRIES) ? window.ADELA_COUNTRIES : [];
  const currentValue = selectElement.value;

  if (countries.length === 0) {
    console.warn("Country list is not available.");
    return;
  }

  const optionsMarkup = countries
    .map((country) => `<option value="${escapeHtml(country)}">${escapeHtml(country)}</option>`)
    .join("");

  selectElement.insertAdjacentHTML("beforeend", optionsMarkup);

  if (currentValue) {
    selectElement.value = currentValue;
  }
}

function updatePriceLabel() {
  if (!priceLabel || !priceModelInput) {
    return;
  }

  const selectedPeriod = normalizePricePeriod(priceModelInput.value);
  priceLabel.textContent = PRICE_PERIOD_LABELS[selectedPeriod];
}

function setSuggestedPlanPrice() {
  if (!priceInput) {
    return;
  }

  if (linkedPlan === "Not linked") {
    return;
  }

  if (priceInput.value) {
    return;
  }

  priceInput.value = PLAN_SUGGESTED_PRICE[linkedPlan] || "";
}

function setStatus(message, type) {
  if (!serviceStatus) {
    return;
  }

  serviceStatus.textContent = message;
  serviceStatus.className = "status";

  if (type === "error") {
    serviceStatus.classList.add("is-error");
  }

  if (type === "success") {
    serviceStatus.classList.add("is-success");
  }
}

function renderServices() {
  if (!serviceList) {
    return;
  }

  const services = readArrayFromStorage(STORAGE_SERVICES_KEY);

  if (services.length === 0) {
    serviceList.innerHTML = "<p class=\"empty\">No services created yet.</p>";
    return;
  }

  serviceList.innerHTML = services
    .slice()
    .reverse()
    .map((service) => {
      const id = String(service.id || "");
      const locationCountry = service.country || "Country not set";
      const locationCity = service.city || "City not set";
      const detailsUrl = `../service.html?serviceId=${encodeURIComponent(id)}`;
      const contactPhone = service.phoneNumber || "N/A";

      return `
        <article class="service-card">
          <h3>${escapeHtml(service.title || "Untitled Service")}</h3>
          <p class="service-meta">${escapeHtml(service.category || "Other")} | ${escapeHtml(formatPriceDisplay(service))}</p>
          <p class="service-meta">Location: ${escapeHtml(locationCity)}, ${escapeHtml(locationCountry)}</p>
          <p class="service-meta">Email: ${escapeHtml(service.contactEmail || "N/A")} | Phone: ${escapeHtml(contactPhone)}</p>
          <p class="service-meta">Rating: ${escapeHtml(getRatingSummary(service))}</p>
          <p class="service-desc">${escapeHtml(service.description || "")}</p>
          <div class="service-foot">
            <span class="service-id">${escapeHtml(service.id || "Unknown ID")}</span>
            <a class="service-open-link" href="${detailsUrl}">Open Service</a>
          </div>
        </article>
      `;
    })
    .join("");
}

populateCountrySelect(countryInput);
updatePriceLabel();
setSuggestedPlanPrice();
renderServices();

if (priceModelInput) {
  priceModelInput.addEventListener("change", updatePriceLabel);
}

if (serviceForm) {
  serviceForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const title = titleInput?.value.trim() || "";
    const category = categoryInput?.value.trim() || "";
    const rawPricePeriod = priceModelInput?.value.trim() || "service";
    const pricePeriod = normalizePricePeriod(rawPricePeriod);
    const price = priceInput?.value.trim() || "";
    const country = countryInput?.value.trim() || "";
    const city = cityInput?.value.trim() || "";
    const contactEmail = emailInput?.value.trim() || "";
    const phoneNumber = phoneInput?.value.trim() || "";
    const description = descriptionInput?.value.trim() || "";

    if (!title || !category || !price || !country || !city || !contactEmail || !phoneNumber || !description) {
      setStatus("Please complete all fields.", "error");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(contactEmail)) {
      setStatus("Please enter a valid email address.", "error");
      return;
    }

    if (!/^\+?[0-9()\-\s]{6,20}$/.test(phoneNumber)) {
      setStatus("Please enter a valid phone number.", "error");
      return;
    }

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setStatus("Price must be greater than 0.", "error");
      return;
    }

    if (description.length < 20) {
      setStatus("Description should be at least 20 characters.", "error");
      return;
    }

    const serviceId = `SRV-${Date.now().toString().slice(-10)}`;
    const serviceRecord = {
      id: serviceId,
      title,
      category,
      price: numericPrice.toFixed(2),
      pricePeriod,
      priceModel: pricePeriod,
      country,
      city,
      contactEmail,
      phoneNumber,
      description,
      ratings: [],
      linkedPlan,
      linkedAmount,
      linkedTx,
      createdAt: new Date().toISOString(),
    };

    const existingServices = readArrayFromStorage(STORAGE_SERVICES_KEY);
    existingServices.push(serviceRecord);
    saveArrayToStorage(STORAGE_SERVICES_KEY, existingServices);

    setStatus(`Service created successfully. Listing ID: ${serviceId}`, "success");
    serviceForm.reset();

    if (priceModelInput) {
      priceModelInput.value = "service";
      updatePriceLabel();
    }

    if (countryInput) {
      countryInput.value = "";
    }

    setSuggestedPlanPrice();
    renderServices();
  });
}
