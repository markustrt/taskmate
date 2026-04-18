const testimonialList = document.getElementById("testimonial-list");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function readServices() {
  try {
    const parsed = JSON.parse(localStorage.getItem("adela_services") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Could not read adela_services", error);
    return [];
  }
}

function formatDate(isoString) {
  if (!isoString) {
    return "Unknown date";
  }

  const parsedDate = new Date(isoString);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown date";
  }

  return parsedDate.toLocaleDateString();
}

function getAllRatings() {
  return readServices()
    .flatMap((service) => {
      const ratings = Array.isArray(service.ratings) ? service.ratings : [];
      return ratings.map((rating) => ({
        ...rating,
        serviceTitle: service.title || "Untitled Service",
      }));
    })
    .filter((rating) => Number.isFinite(Number(rating.stars)))
    .sort((left, right) => new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime());
}

function renderStars(starCount) {
  const numeric = Math.max(1, Math.min(5, Number(starCount)));
  return `${"&#9733;".repeat(numeric)}${"&#9734;".repeat(5 - numeric)}`;
}

function renderTestimonials() {
  if (!testimonialList) {
    return;
  }

  const ratings = getAllRatings().slice(0, 9);
  if (ratings.length === 0) {
    testimonialList.innerHTML = `
      <article class="card">
        <p class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</p>
        <p>"Amazing service, super fast and reliable!"</p>
        <p class="meta">Alex | Demo review</p>
      </article>
      <article class="card">
        <p class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</p>
        <p>"Helped me save a lot of time. Highly recommend."</p>
        <p class="meta">Maria | Demo review</p>
      </article>
    `;
    return;
  }

  testimonialList.innerHTML = ratings
    .map((rating) => {
      const stars = renderStars(rating.stars);
      const comment = rating.comment || "Great service and communication.";
      const customerName = rating.customerName || "Customer";
      const serviceTitle = rating.serviceTitle || "Service";
      return `
        <article class="card">
          <p class="stars">${stars}</p>
          <p>"${escapeHtml(comment)}"</p>
          <p class="meta">${escapeHtml(customerName)} | ${escapeHtml(serviceTitle)} | ${escapeHtml(formatDate(rating.createdAt))}</p>
        </article>
      `;
    })
    .join("");
}

window.addEventListener("storage", (event) => {
  if (event.key === "adela_services") {
    renderTestimonials();
  }
});

renderTestimonials();
