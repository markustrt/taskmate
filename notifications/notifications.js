const STORAGE_SERVICES_KEY = "adela_services";
const STORAGE_BOOKINGS_KEY = "adela_bookings";

const refreshBtn = document.getElementById("refresh-btn");
const notificationsState = document.getElementById("notifications-state");
const notificationList = document.getElementById("notification-list");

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

function formatDate(isoString) {
  if (!isoString) {
    return "Unknown time";
  }

  const parsedDate = new Date(isoString);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown time";
  }

  return parsedDate.toLocaleString();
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

function getServiceMap() {
  return readArrayFromStorage(STORAGE_SERVICES_KEY).reduce((map, service) => {
    map[String(service.id || "")] = service;
    return map;
  }, {});
}

function getLatestMessage(booking) {
  const messages = Array.isArray(booking.messages) ? booking.messages : [];
  if (messages.length === 0) {
    return null;
  }

  return messages
    .slice()
    .sort((left, right) => new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime())[0];
}

function getConversationNotifications() {
  const bookings = readArrayFromStorage(STORAGE_BOOKINGS_KEY);
  const serviceMap = getServiceMap();

  return bookings
    .map((booking) => {
      const latestMessage = getLatestMessage(booking);
      const service = serviceMap[String(booking.serviceId || "")] || null;
      return {
        booking,
        service,
        latestMessage,
      };
    })
    .filter((entry) => entry.latestMessage)
    .sort(
      (left, right) =>
        new Date(right.latestMessage?.createdAt || 0).getTime() - new Date(left.latestMessage?.createdAt || 0).getTime()
    );
}

function setState(message) {
  if (!notificationsState) {
    return;
  }

  notificationsState.textContent = message;
}

function renderNotifications() {
  if (!notificationList) {
    return;
  }

  const entries = getConversationNotifications();
  if (entries.length === 0) {
    setState("No messages yet.");
    notificationList.innerHTML = "<p class=\"notification-empty\">New booking and chat messages will appear here.</p>";
    return;
  }

  setState(`${entries.length} conversation${entries.length === 1 ? "" : "s"} with message activity.`);

  notificationList.innerHTML = entries
    .map((entry) => {
      const serviceId = String(entry.booking.serviceId || "");
      const bookingId = String(entry.booking.id || "");
      const serviceTitle = entry.service?.title || "Service unavailable";
      const customerName = entry.booking.customerName || "Customer";
      const customerLocation = `${entry.booking.customerCity || "City not set"}, ${entry.booking.customerCountry || "Country not set"}`;
      const messageRole = normalizeText(entry.latestMessage?.role) === "seller" ? "Seller" : "Customer";
      const messageText = entry.latestMessage?.text || "";
      const messageTime = formatDate(entry.latestMessage?.createdAt);
      const bookingStatus = getBookingStatusLabel(entry.booking.status);

      const customerLink = `../service.html?serviceId=${encodeURIComponent(serviceId)}&bookingId=${encodeURIComponent(bookingId)}`;
      const sellerLink = `../seller/seller.html?serviceId=${encodeURIComponent(serviceId)}&bookingId=${encodeURIComponent(bookingId)}`;

      return `
        <article class="notification-card">
          <h3 class="notification-title">${escapeHtml(serviceTitle)}</h3>
          <p class="notification-meta">Booking ${escapeHtml(bookingId)} | ${escapeHtml(bookingStatus)} | ${escapeHtml(customerName)}</p>
          <p class="notification-meta">Customer location: ${escapeHtml(customerLocation)} | Last update: ${escapeHtml(messageTime)}</p>
          <p class="notification-message"><strong>${escapeHtml(messageRole)}:</strong> ${escapeHtml(messageText)}</p>
          <div class="notification-actions">
            <a class="action-btn" href="${customerLink}">Open Customer Chat</a>
            <a class="action-btn secondary-btn" href="${sellerLink}">Open Seller Chat</a>
          </div>
        </article>
      `;
    })
    .join("");
}

if (refreshBtn) {
  refreshBtn.addEventListener("click", () => {
    renderNotifications();
  });
}

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_BOOKINGS_KEY || event.key === STORAGE_SERVICES_KEY) {
    renderNotifications();
  }
});

renderNotifications();
