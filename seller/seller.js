const STORAGE_SERVICES_KEY = "adela_services";
const STORAGE_BOOKINGS_KEY = "adela_bookings";
const STORAGE_SESSION_KEY = "adela_seller_session";

const connectForm = document.getElementById("connect-form");
const sellerEmailInput = document.getElementById("seller-email");
const sellerNameInput = document.getElementById("seller-name");
const connectStatusText = document.getElementById("connect-status");
const sessionBox = document.getElementById("session-box");
const sessionText = document.getElementById("session-text");
const disconnectBtn = document.getElementById("disconnect-btn");

const servicePicker = document.getElementById("seller-service-picker");
const bookingPicker = document.getElementById("seller-booking-picker");
const bookingStateText = document.getElementById("seller-booking-state");
const progressBtn = document.getElementById("seller-progress-btn");
const completeBtn = document.getElementById("seller-complete-btn");
const chatLog = document.getElementById("seller-chat-log");
const messageForm = document.getElementById("seller-message-form");
const messageTextInput = document.getElementById("seller-message-text");
const messageStatusText = document.getElementById("seller-message-status");

const queryParams = new URLSearchParams(window.location.search);
const requestedServiceId = queryParams.get("serviceId") || "";
const requestedBookingId = queryParams.get("bookingId") || "";

let activeSeller = null;
let activeServiceId = "";
let activeBookingId = "";
let shouldApplyRequestedService = Boolean(requestedServiceId);
let shouldApplyRequestedBooking = Boolean(requestedBookingId);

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

function deriveNameFromEmail(emailValue) {
  const localPart = String(emailValue || "").split("@")[0] || "";
  return localPart.trim() || "Seller";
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

function readSession() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_SESSION_KEY) || "null");
    if (parsed && typeof parsed === "object" && parsed.email) {
      return parsed;
    }
  } catch (error) {
    console.error("Could not parse seller session", error);
  }

  return null;
}

function saveSession(session) {
  localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
}

function clearSession() {
  localStorage.removeItem(STORAGE_SESSION_KEY);
}

function getServices() {
  return readArrayFromStorage(STORAGE_SERVICES_KEY);
}

function getBookings() {
  return readArrayFromStorage(STORAGE_BOOKINGS_KEY);
}

function saveBookings(bookings) {
  saveArrayToStorage(STORAGE_BOOKINGS_KEY, bookings);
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

function setWorkspaceEnabled(enabled) {
  [servicePicker, bookingPicker, progressBtn, completeBtn, messageTextInput].forEach((element) => {
    if (element) {
      element.disabled = !enabled;
    }
  });

  if (messageForm) {
    messageForm.querySelectorAll("button").forEach((button) => {
      button.disabled = !enabled;
    });
  }
}

function getOwnedServices() {
  if (!activeSeller) {
    return [];
  }

  const sellerEmail = normalizeText(activeSeller.email);
  return getServices()
    .filter((service) => normalizeText(service.contactEmail) === sellerEmail)
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
}

function getOwnedBookings() {
  const serviceIds = new Set(getOwnedServices().map((service) => String(service.id || "")));
  return getBookings()
    .filter((booking) => serviceIds.has(String(booking.serviceId || "")))
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
}

function getServiceBookings(serviceId) {
  return getOwnedBookings().filter((booking) => String(booking.serviceId || "") === String(serviceId || ""));
}

function getActiveBooking() {
  if (!activeBookingId) {
    return null;
  }

  return getServiceBookings(activeServiceId).find((booking) => booking.id === activeBookingId) || null;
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

function renderSession() {
  if (sessionBox) {
    sessionBox.classList.toggle("is-hidden", !activeSeller);
  }

  if (sessionText) {
    if (!activeSeller) {
      sessionText.textContent = "";
    } else {
      const sellerName = activeSeller.name || deriveNameFromEmail(activeSeller.email);
      sessionText.textContent = `Connected as ${sellerName} (${activeSeller.email})`;
    }
  }

  if (sellerEmailInput) {
    sellerEmailInput.value = activeSeller?.email || "";
  }

  if (sellerNameInput) {
    sellerNameInput.value = activeSeller?.name || "";
  }
}

function renderServicePicker() {
  if (!servicePicker) {
    return;
  }

  const ownedServices = getOwnedServices();
  if (!activeSeller) {
    activeServiceId = "";
    servicePicker.innerHTML = "<option value=\"\">Connect seller account first</option>";
    servicePicker.disabled = true;
    return;
  }

  if (ownedServices.length === 0) {
    activeServiceId = "";
    servicePicker.innerHTML = "<option value=\"\">No services found for this email</option>";
    servicePicker.disabled = true;
    return;
  }

  servicePicker.disabled = false;
  const hasRequestedService =
    shouldApplyRequestedService &&
    ownedServices.some((service) => String(service.id || "") === String(requestedServiceId));

  if (hasRequestedService) {
    activeServiceId = String(requestedServiceId);
    shouldApplyRequestedService = false;
  } else if (!ownedServices.some((service) => String(service.id || "") === activeServiceId)) {
    activeServiceId = String(ownedServices[0].id || "");
  }

  servicePicker.innerHTML = ownedServices
    .map(
      (service) =>
        `<option value="${escapeHtml(service.id || "")}">${escapeHtml(service.title || "Untitled Service")} | ${escapeHtml(service.id || "")}</option>`
    )
    .join("");

  servicePicker.value = activeServiceId;
}

function renderBookingPicker() {
  if (!bookingPicker) {
    return;
  }

  const bookings = getServiceBookings(activeServiceId);
  if (!activeSeller || !activeServiceId) {
    activeBookingId = "";
    bookingPicker.innerHTML = "<option value=\"\">No service selected</option>";
    bookingPicker.disabled = true;
    return;
  }

  if (bookings.length === 0) {
    activeBookingId = "";
    bookingPicker.innerHTML = "<option value=\"\">No bookings for this service</option>";
    bookingPicker.disabled = true;
    return;
  }

  bookingPicker.disabled = false;
  const hasRequestedBooking =
    shouldApplyRequestedBooking &&
    bookings.some((booking) => String(booking.id || "") === String(requestedBookingId));

  if (hasRequestedBooking) {
    activeBookingId = String(requestedBookingId);
    shouldApplyRequestedBooking = false;
  } else if (!bookings.some((booking) => booking.id === activeBookingId)) {
    activeBookingId = bookings[0].id;
  }

  bookingPicker.innerHTML = bookings
    .map((booking) => {
      const status = getBookingStatusLabel(booking.status);
      const ratedLabel = booking.rated ? " | Rated" : " | Not rated";
      return `<option value="${escapeHtml(booking.id)}">${escapeHtml(booking.customerName || "Customer")} | ${escapeHtml(status)}${escapeHtml(ratedLabel)}</option>`;
    })
    .join("");

  bookingPicker.value = activeBookingId;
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

  const status = getBookingStatusLabel(booking.status);
  const ratedLabel = booking.rated ? "Rated" : "Not rated";
  bookingStateText.textContent = `Booking ${booking.id} | ${status} | ${ratedLabel}`;
}

function renderChatLog() {
  if (!chatLog) {
    return;
  }

  const booking = getActiveBooking();
  if (!booking) {
    chatLog.innerHTML = "<p class=\"chat-empty\">No booking selected.</p>";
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

function refreshWorkspace() {
  renderSession();
  renderServicePicker();
  renderBookingPicker();
  renderBookingState();
  renderChatLog();

  const enabled = Boolean(activeSeller && activeServiceId && activeBookingId);
  setWorkspaceEnabled(enabled);
}

activeSeller = readSession();
refreshWorkspace();

if (connectForm) {
  connectForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const sellerEmail = connectForm.elements.namedItem("sellerEmail")?.value.trim() || "";
    const sellerName = connectForm.elements.namedItem("sellerName")?.value.trim() || "";

    if (!sellerEmail) {
      setStatus(connectStatusText, "Please enter seller email.", "error");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(sellerEmail)) {
      setStatus(connectStatusText, "Please enter a valid email address.", "error");
      return;
    }

    if (!sellerName) {
      setStatus(connectStatusText, "Please enter your name.", "error");
      return;
    }

    const ownedServices = getServices().filter(
      (service) => normalizeText(service.contactEmail) === normalizeText(sellerEmail)
    );

    if (ownedServices.length === 0) {
      setStatus(connectStatusText, "No services found for this email. Use the same contact email from service registration.", "error");
      activeSeller = null;
      clearSession();
      refreshWorkspace();
      return;
    }

    activeSeller = {
      email: sellerEmail,
      name: sellerName,
      connectedAt: new Date().toISOString(),
    };
    saveSession(activeSeller);
    setStatus(connectStatusText, "Seller account connected.", "success");
    refreshWorkspace();
  });
}

if (disconnectBtn) {
  disconnectBtn.addEventListener("click", () => {
    activeSeller = null;
    activeServiceId = "";
    activeBookingId = "";
    clearSession();
    setStatus(connectStatusText, "Seller account disconnected.", "success");
    setStatus(messageStatusText, "", "success");
    refreshWorkspace();
  });
}

if (servicePicker) {
  servicePicker.addEventListener("change", () => {
    activeServiceId = servicePicker.value;
    activeBookingId = "";
    refreshWorkspace();
  });
}

if (bookingPicker) {
  bookingPicker.addEventListener("change", () => {
    activeBookingId = bookingPicker.value;
    refreshWorkspace();
  });
}

if (messageForm) {
  messageForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const booking = getActiveBooking();
    if (!booking) {
      setStatus(messageStatusText, "Select a booking first.", "error");
      return;
    }

    const messageText = messageTextInput?.value.trim() || "";
    if (!messageText) {
      setStatus(messageStatusText, "Message cannot be empty.", "error");
      return;
    }

    updateBooking(booking.id, (target) => ({
      ...target,
      messages: [
        ...(Array.isArray(target.messages) ? target.messages : []),
        {
          id: `MSG-${Date.now().toString().slice(-10)}`,
          role: "seller",
          text: messageText,
          createdAt: new Date().toISOString(),
        },
      ],
      updatedAt: new Date().toISOString(),
    }));

    if (messageTextInput) {
      messageTextInput.value = "";
    }

    setStatus(messageStatusText, "Seller reply sent.", "success");
    refreshWorkspace();
  });
}

if (progressBtn) {
  progressBtn.addEventListener("click", () => {
    const booking = getActiveBooking();
    if (!booking) {
      setStatus(messageStatusText, "Select a booking first.", "error");
      return;
    }

    if (booking.status === "completed") {
      setStatus(messageStatusText, "Completed bookings cannot return to in progress.", "error");
      return;
    }

    if (booking.status === "in_progress") {
      setStatus(messageStatusText, "Booking is already in progress.", "success");
      return;
    }

    updateBooking(booking.id, (target) => ({
      ...target,
      status: "in_progress",
      updatedAt: new Date().toISOString(),
      messages: [
        ...(Array.isArray(target.messages) ? target.messages : []),
        {
          id: `MSG-${Date.now().toString().slice(-10)}`,
          role: "seller",
          text: "Your booking is now in progress.",
          createdAt: new Date().toISOString(),
        },
      ],
    }));

    setStatus(messageStatusText, "Booking marked as in progress.", "success");
    refreshWorkspace();
  });
}

if (completeBtn) {
  completeBtn.addEventListener("click", () => {
    const booking = getActiveBooking();
    if (!booking) {
      setStatus(messageStatusText, "Select a booking first.", "error");
      return;
    }

    if (booking.status === "completed") {
      setStatus(messageStatusText, "Booking is already completed.", "success");
      return;
    }

    updateBooking(booking.id, (target) => ({
      ...target,
      status: "completed",
      updatedAt: new Date().toISOString(),
      messages: [
        ...(Array.isArray(target.messages) ? target.messages : []),
        {
          id: `MSG-${Date.now().toString().slice(-10)}`,
          role: "seller",
          text: "The service is completed. You can now leave a rating.",
          createdAt: new Date().toISOString(),
        },
      ],
    }));

    setStatus(messageStatusText, "Booking marked as completed.", "success");
    refreshWorkspace();
  });
}

window.addEventListener("storage", (event) => {
  if (
    event.key === STORAGE_SERVICES_KEY ||
    event.key === STORAGE_BOOKINGS_KEY ||
    event.key === STORAGE_SESSION_KEY
  ) {
    activeSeller = readSession();
    refreshWorkspace();
  }
});
