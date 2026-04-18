const STORAGE_SERVICES_KEY = "adela_services";
const STORAGE_BOOKINGS_KEY = "adela_bookings";
const STORAGE_USER_LOCATION_KEY = "adela_user_location";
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
const serviceId = params.get("serviceId") || "";
const requestedBookingId = params.get("bookingId") || "";

const serviceTitleText = document.getElementById("service-title");
const serviceSummaryText = document.getElementById("service-summary");
const serviceMetaText = document.getElementById("service-meta");
const serviceLocationText = document.getElementById("service-location");
const serviceContactText = document.getElementById("service-contact");
const serviceRatingText = document.getElementById("service-rating");
const serviceDescriptionText = document.getElementById("service-description");

const bookingForm = document.getElementById("booking-form");
const bookingStatusText = document.getElementById("booking-status");
const bookingPicker = document.getElementById("booking-picker");
const bookingStateText = document.getElementById("booking-state");
const sellerPortalLink = document.getElementById("seller-portal-link");

const chatLog = document.getElementById("chat-log");
const messageForm = document.getElementById("message-form");
const messageTextInput = document.getElementById("message-text");
const messageStatusText = document.getElementById("message-status");

const ratingForm = document.getElementById("rating-form");
const ratingGateText = document.getElementById("rating-gate");
const starPicker = document.getElementById("star-picker");
const ratingCommentInput = document.getElementById("rating-comment");
const ratingStatusText = document.getElementById("rating-status");
const ratingList = document.getElementById("rating-list");

const customerCountryInput = document.getElementById("customer-country");
const customerCityInput = document.getElementById("customer-city");

let activeBookingId = requestedBookingId;
let selectedStars = 0;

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

function saveArrayToStorage(storageKey, value) {
  localStorage.setItem(storageKey, JSON.stringify(value));
}

function getServices() {
  return readArrayFromStorage(STORAGE_SERVICES_KEY);
}

function saveServices(services) {
  saveArrayToStorage(STORAGE_SERVICES_KEY, services);
}

function getBookings() {
  return readArrayFromStorage(STORAGE_BOOKINGS_KEY);
}

function saveBookings(bookings) {
  saveArrayToStorage(STORAGE_BOOKINGS_KEY, bookings);
}

function findService() {
  const services = getServices();
  return services.find((service) => String(service.id || "") === serviceId) || null;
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

function formatDate(isoString) {
  if (!isoString) {
    return "Unknown time";
  }

  const dateValue = new Date(isoString);
  if (Number.isNaN(dateValue.getTime())) {
    return "Unknown time";
  }

  return dateValue.toLocaleString();
}

function getRatingsFromService(service) {
  return Array.isArray(service?.ratings) ? service.ratings : [];
}

function getRatingStats(service) {
  const ratings = getRatingsFromService(service);
  const starValues = ratings
    .map((rating) => Number(rating.stars))
    .filter((value) => Number.isFinite(value) && value >= 1 && value <= 5);

  if (starValues.length === 0) {
    return { average: 0, count: 0 };
  }

  const average = starValues.reduce((sum, value) => sum + value, 0) / starValues.length;
  return { average, count: starValues.length };
}

function renderStars(value) {
  const rounded = Math.round(value);
  const filled = "&#9733;".repeat(Math.max(0, Math.min(5, rounded)));
  const empty = "&#9734;".repeat(Math.max(0, 5 - rounded));
  return `${filled}${empty}`;
}

function setStatus(element, message, type) {
  if (!element) {
    return;
  }

  element.textContent = message;
  element.className = "status";

  if (type === "error") {
    element.classList.add("is-error");
  }

  if (type === "success") {
    element.classList.add("is-success");
  }
}

function populateCountrySelect(selectElement, selectedCountry = "") {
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

  if (selectedCountry) {
    selectElement.value = selectedCountry;
  }
}

function getServiceBookings() {
  return getBookings()
    .filter((booking) => String(booking.serviceId || "") === serviceId)
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
}

function getBookingStatusLabel(status) {
  if (status === "requested") {
    return "Requested";
  }

  if (status === "in_progress") {
    return "In progress";
  }

  if (status === "completed") {
    return "Completed";
  }

  return "Unknown";
}

function getActiveBooking() {
  if (!activeBookingId) {
    return null;
  }

  return getServiceBookings().find((booking) => booking.id === activeBookingId) || null;
}

function setFormDisabled(formElement, disabled) {
  if (!formElement) {
    return;
  }

  formElement.querySelectorAll("input, select, textarea, button").forEach((field) => {
    field.disabled = disabled;
  });
}

function renderServiceDetails() {
  const service = findService();

  if (!service) {
    if (serviceTitleText) {
      serviceTitleText.textContent = "Service not found";
    }

    if (serviceSummaryText) {
      serviceSummaryText.textContent = "This service may have been removed.";
    }

    if (serviceMetaText) {
      serviceMetaText.textContent = "";
    }

    if (serviceLocationText) {
      serviceLocationText.textContent = "";
    }

    if (serviceContactText) {
      serviceContactText.textContent = "";
    }

    if (serviceRatingText) {
      serviceRatingText.textContent = "";
    }

    if (serviceDescriptionText) {
      serviceDescriptionText.textContent = "";
    }

    setFormDisabled(bookingForm, true);
    setFormDisabled(messageForm, true);
    setFormDisabled(ratingForm, true);

    return;
  }

  const ratingStats = getRatingStats(service);

  if (serviceTitleText) {
    serviceTitleText.textContent = service.title || "Untitled Service";
  }

  if (serviceSummaryText) {
    serviceSummaryText.textContent = "Create a booking and send customer messages. Seller replies from the Seller Portal.";
  }

  if (serviceMetaText) {
    serviceMetaText.textContent = `${service.category || "Other"} | ${formatPriceDisplay(service)} | ID: ${service.id || "Unknown"}`;
  }

  if (serviceLocationText) {
    const city = service.city || "City not set";
    const country = service.country || "Country not set";
    serviceLocationText.textContent = `Location: ${city}, ${country}`;
  }

  if (serviceContactText) {
    serviceContactText.textContent = `Seller contact: ${service.contactEmail || "N/A"} | ${service.phoneNumber || "N/A"}`;
  }

  if (serviceRatingText) {
    if (ratingStats.count === 0) {
      serviceRatingText.textContent = "Rating: Not rated yet";
    } else {
      serviceRatingText.innerHTML = `Rating: <span>${renderStars(ratingStats.average)}</span> ${ratingStats.average.toFixed(1)}/5 (${ratingStats.count} rating${ratingStats.count === 1 ? "" : "s"})`;
    }
  }

  if (serviceDescriptionText) {
    serviceDescriptionText.textContent = service.description || "";
  }
}

function renderBookingPicker() {
  if (!bookingPicker) {
    return;
  }

  const bookings = getServiceBookings();

  if (bookings.length === 0) {
    activeBookingId = "";
    bookingPicker.innerHTML = "<option value=\"\">No bookings yet</option>";
    bookingPicker.disabled = true;
    return;
  }

  bookingPicker.disabled = false;
  if (!bookings.some((booking) => booking.id === activeBookingId)) {
    activeBookingId = bookings[0].id;
  }

  bookingPicker.innerHTML = bookings
    .map((booking) => {
      const status = getBookingStatusLabel(booking.status);
      const ratingMarker = booking.rated ? " | Rated" : "";
      return `<option value="${escapeHtml(booking.id)}">${escapeHtml(booking.customerName || "Customer")} | ${escapeHtml(status)}${escapeHtml(ratingMarker)}</option>`;
    })
    .join("");

  bookingPicker.value = activeBookingId;
}

function renderSellerPortalLink() {
  if (!sellerPortalLink) {
    return;
  }

  const sellerParams = new URLSearchParams();
  if (serviceId) {
    sellerParams.set("serviceId", serviceId);
  }

  if (activeBookingId) {
    sellerParams.set("bookingId", activeBookingId);
  }

  const query = sellerParams.toString();
  sellerPortalLink.href = query ? `seller/seller.html?${query}` : "seller/seller.html";
}

function renderChatLog() {
  if (!chatLog) {
    return;
  }

  const booking = getActiveBooking();

  if (!booking) {
    chatLog.innerHTML = "<p class=\"chat-empty\">Create a booking to open chat.</p>";
    return;
  }

  const messages = Array.isArray(booking.messages) ? booking.messages : [];

  if (messages.length === 0) {
    chatLog.innerHTML = "<p class=\"chat-empty\">No messages yet.</p>";
    return;
  }

  chatLog.innerHTML = messages
    .map((message) => {
      const role = message.role === "seller" ? "Seller" : "Customer";
      const className = message.role === "seller" ? "is-seller" : "is-customer";
      return `
        <article class="chat-message ${className}">
          <p class="chat-meta">${escapeHtml(role)} | ${escapeHtml(formatDate(message.createdAt))}</p>
          <p>${escapeHtml(message.text || "")}</p>
        </article>
      `;
    })
    .join("");
}

function setRatingFormEnabled(enabled) {
  if (!ratingForm) {
    return;
  }

  ratingForm.querySelectorAll("button, textarea").forEach((element) => {
    if (element.id === "rating-status") {
      return;
    }

    element.disabled = !enabled;
  });
}

function renderRatingGate() {
  const booking = getActiveBooking();

  if (!ratingGateText) {
    return;
  }

  if (!booking) {
    ratingGateText.textContent = "Choose a booking first. Rating unlocks after completion.";
    setRatingFormEnabled(false);
    return;
  }

  if (booking.status !== "completed") {
    ratingGateText.textContent = "You can rate only after this booking is marked as completed.";
    setRatingFormEnabled(false);
    return;
  }

  if (booking.rated) {
    ratingGateText.textContent = "This booking is already rated.";
    setRatingFormEnabled(false);
    return;
  }

  ratingGateText.textContent = "Booking completed. Select stars and submit your rating.";
  setRatingFormEnabled(true);
}

function renderBookingState() {
  if (!bookingStateText) {
    return;
  }

  const booking = getActiveBooking();
  if (!booking) {
    bookingStateText.textContent = "No active booking selected.";
    return;
  }

  const statusLabel = getBookingStatusLabel(booking.status);
  const ratedLabel = booking.rated ? " | Rated" : " | Not rated";
  bookingStateText.textContent = `Booking ${booking.id} | ${statusLabel}${ratedLabel}`;
}

function renderStarPicker() {
  if (!starPicker) {
    return;
  }

  starPicker.innerHTML = "";

  for (let starValue = 1; starValue <= 5; starValue += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "star-btn";
    button.setAttribute("aria-label", `${starValue} stars`);
    button.innerHTML = "&#9733;";

    if (starValue <= selectedStars) {
      button.classList.add("is-active");
    }

    button.addEventListener("click", () => {
      selectedStars = starValue;
      renderStarPicker();
    });

    starPicker.appendChild(button);
  }
}

function renderRatings() {
  if (!ratingList) {
    return;
  }

  const service = findService();
  if (!service) {
    ratingList.innerHTML = "<p class=\"rating-empty\">No ratings yet.</p>";
    return;
  }

  const ratings = getRatingsFromService(service)
    .slice()
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  if (ratings.length === 0) {
    ratingList.innerHTML = "<p class=\"rating-empty\">No ratings yet.</p>";
    return;
  }

  ratingList.innerHTML = ratings
    .map((rating) => {
      const starValue = Number(rating.stars);
      const safeStars = Number.isFinite(starValue) ? Math.max(1, Math.min(5, starValue)) : 0;
      const stars = "&#9733;".repeat(safeStars) + "&#9734;".repeat(Math.max(0, 5 - safeStars));
      const comment = rating.comment || "No comment provided.";
      const reviewer = rating.customerName || "Customer";

      return `
        <article class="rating-card">
          <p class="rating-stars">${stars} (${safeStars}/5)</p>
          <p class="meta">${escapeHtml(comment)}</p>
          <p class="meta">${escapeHtml(reviewer)} | ${escapeHtml(formatDate(rating.createdAt))}</p>
        </article>
      `;
    })
    .join("");
}

function updateBooking(bookingId, updater) {
  const bookings = getBookings();
  const bookingIndex = bookings.findIndex((booking) => booking.id === bookingId);

  if (bookingIndex === -1) {
    return null;
  }

  const updatedBooking = updater({ ...bookings[bookingIndex] });
  bookings[bookingIndex] = updatedBooking;
  saveBookings(bookings);
  return updatedBooking;
}

function updateService(serviceUpdater) {
  const services = getServices();
  const serviceIndex = services.findIndex((service) => String(service.id || "") === serviceId);

  if (serviceIndex === -1) {
    return null;
  }

  const updatedService = serviceUpdater({ ...services[serviceIndex] });
  services[serviceIndex] = updatedService;
  saveServices(services);
  return updatedService;
}

function createInitialBookingMessage(service, bookingNote) {
  return `Hello, I want to book "${service.title || "this service"}". ${bookingNote}`;
}

function resetRatingForm() {
  selectedStars = 0;
  if (ratingCommentInput) {
    ratingCommentInput.value = "";
  }
  renderStarPicker();
}

function refreshAll() {
  renderServiceDetails();
  renderBookingPicker();
  renderSellerPortalLink();
  renderBookingState();
  renderChatLog();
  renderRatingGate();
  renderRatings();
}

function rememberUserLocation(country, city) {
  const payload = {
    country: String(country || "").trim(),
    city: String(city || "").trim(),
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(STORAGE_USER_LOCATION_KEY, JSON.stringify(payload));
}

function loadSavedLocation() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_USER_LOCATION_KEY) || "{}");
    if (parsed && typeof parsed === "object") {
      return parsed;
    }
  } catch (error) {
    console.error("Could not read saved location", error);
  }

  return {};
}

populateCountrySelect(customerCountryInput);
renderStarPicker();
refreshAll();

const savedLocation = loadSavedLocation();
if (customerCountryInput && savedLocation.country) {
  customerCountryInput.value = savedLocation.country;
}

if (customerCityInput && savedLocation.city) {
  customerCityInput.value = savedLocation.city;
}

if (bookingForm) {
  bookingForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const service = findService();
    if (!service) {
      setStatus(bookingStatusText, "Service is unavailable.", "error");
      return;
    }

    const customerName = bookingForm.elements.namedItem("customerName")?.value.trim() || "";
    const customerEmail = bookingForm.elements.namedItem("customerEmail")?.value.trim() || "";
    const customerCountry = bookingForm.elements.namedItem("customerCountry")?.value.trim() || "";
    const customerCity = bookingForm.elements.namedItem("customerCity")?.value.trim() || "";
    const bookingNote = bookingForm.elements.namedItem("bookingNote")?.value.trim() || "";

    if (!customerName || !customerEmail || !customerCountry || !customerCity || !bookingNote) {
      setStatus(bookingStatusText, "Please complete all booking fields.", "error");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(customerEmail)) {
      setStatus(bookingStatusText, "Please enter a valid email address.", "error");
      return;
    }

    const bookingId = `BK-${Date.now().toString().slice(-10)}`;
    const now = new Date().toISOString();
    const bookingRecord = {
      id: bookingId,
      serviceId,
      customerName,
      customerEmail,
      customerCountry,
      customerCity,
      bookingNote,
      status: "requested",
      rated: false,
      ratingId: "",
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: `MSG-${Date.now().toString().slice(-10)}`,
          role: "customer",
          text: createInitialBookingMessage(service, bookingNote),
          createdAt: now,
        },
      ],
    };

    const bookings = getBookings();
    bookings.push(bookingRecord);
    saveBookings(bookings);

    rememberUserLocation(customerCountry, customerCity);
    setStatus(bookingStatusText, `Booking created. Booking ID: ${bookingId}`, "success");
    bookingForm.reset();

    if (customerCountryInput) {
      customerCountryInput.value = customerCountry;
    }

    if (customerCityInput) {
      customerCityInput.value = customerCity;
    }

    activeBookingId = bookingId;
    refreshAll();
  });
}

if (bookingPicker) {
  bookingPicker.addEventListener("change", () => {
    activeBookingId = bookingPicker.value;
    refreshAll();
  });
}

if (messageForm) {
  messageForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const booking = getActiveBooking();
    if (!booking) {
      setStatus(messageStatusText, "Select a booking to send messages.", "error");
      return;
    }

    const messageText = messageTextInput?.value.trim() || "";
    if (!messageText) {
      setStatus(messageStatusText, "Message cannot be empty.", "error");
      return;
    }

    updateBooking(booking.id, (target) => {
      const messages = Array.isArray(target.messages) ? target.messages : [];
      messages.push({
        id: `MSG-${Date.now().toString().slice(-10)}`,
        role: "customer",
        text: messageText,
        createdAt: new Date().toISOString(),
      });

      return {
        ...target,
        messages,
        updatedAt: new Date().toISOString(),
      };
    });

    if (messageTextInput) {
      messageTextInput.value = "";
    }

    setStatus(messageStatusText, "Message sent.", "success");
    refreshAll();
  });
}

if (ratingForm) {
  ratingForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const booking = getActiveBooking();
    if (!booking) {
      setStatus(ratingStatusText, "Select a booking first.", "error");
      return;
    }

    if (booking.status !== "completed") {
      setStatus(ratingStatusText, "Rating is only available after completion.", "error");
      return;
    }

    if (booking.rated) {
      setStatus(ratingStatusText, "This booking was already rated.", "error");
      return;
    }

    if (selectedStars < 1 || selectedStars > 5) {
      setStatus(ratingStatusText, "Please select a star rating.", "error");
      return;
    }

    const ratingComment = ratingCommentInput?.value.trim() || "";
    const ratingId = `RT-${Date.now().toString().slice(-10)}`;
    const now = new Date().toISOString();

    const updatedService = updateService((target) => {
      const ratings = Array.isArray(target.ratings) ? target.ratings : [];
      ratings.push({
        id: ratingId,
        bookingId: booking.id,
        customerName: booking.customerName || "Customer",
        stars: selectedStars,
        comment: ratingComment,
        createdAt: now,
      });

      return {
        ...target,
        ratings,
      };
    });

    if (!updatedService) {
      setStatus(ratingStatusText, "Could not save rating because service was not found.", "error");
      return;
    }

    updateBooking(booking.id, (target) => ({
      ...target,
      rated: true,
      ratingId,
      updatedAt: now,
    }));

    setStatus(ratingStatusText, "Rating submitted successfully.", "success");
    resetRatingForm();
    refreshAll();
  });
}

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_SERVICES_KEY || event.key === STORAGE_BOOKINGS_KEY) {
    refreshAll();
  }
});
