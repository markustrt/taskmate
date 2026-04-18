const transactionForm = document.getElementById("transaction-form");
const statusMessage = document.getElementById("form-status");
const cardInput = document.getElementById("card-number");
const cvvInput = document.getElementById("cvv");
const countryInput = document.getElementById("country");
const nextLink = document.createElement("a");

nextLink.className = "next-link is-hidden";
nextLink.textContent = "Continue: Create Service";
nextLink.href = "../create-service.html";

if (statusMessage) {
  statusMessage.insertAdjacentElement("afterend", nextLink);
}

function setStatus(message, type) {
  if (!statusMessage) {
    return;
  }

  statusMessage.textContent = message;
  statusMessage.className = "status";

  if (type === "error") {
    statusMessage.classList.add("is-error");
  }

  if (type === "success") {
    statusMessage.classList.add("is-success");
  }
}

function isExpiryValid(value) {
  if (!value) {
    return false;
  }

  const [year, month] = value.split("-").map(Number);

  if (!year || !month) {
    return false;
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (year < currentYear) {
    return false;
  }

  if (year === currentYear && month < currentMonth) {
    return false;
  }

  return true;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function populateCountrySelect(selectElement) {
  if (!selectElement) {
    return;
  }

  const countries = Array.isArray(window.ADELA_COUNTRIES) ? window.ADELA_COUNTRIES : [];
  if (countries.length === 0) {
    return;
  }

  const selectedValue = selectElement.value;
  selectElement.insertAdjacentHTML(
    "beforeend",
    countries.map((country) => `<option value="${escapeHtml(country)}">${escapeHtml(country)}</option>`).join("")
  );

  if (selectedValue) {
    selectElement.value = selectedValue;
  }
}

populateCountrySelect(countryInput);

if (cardInput) {
  cardInput.addEventListener("input", () => {
    const digitsOnly = cardInput.value.replace(/\D/g, "").slice(0, 16);
    cardInput.value = digitsOnly.replace(/(\d{4})(?=\d)/g, "$1 ");
  });
}

if (cvvInput) {
  cvvInput.addEventListener("input", () => {
    cvvInput.value = cvvInput.value.replace(/\D/g, "").slice(0, 4);
  });
}

if (transactionForm) {
  transactionForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const fullName = transactionForm.elements.namedItem("fullName")?.value.trim();
    const email = transactionForm.elements.namedItem("email")?.value.trim();
    const phone = transactionForm.elements.namedItem("phone")?.value.trim();
    const cardholder = transactionForm.elements.namedItem("cardholder")?.value.trim();
    const cardNumberRaw = transactionForm.elements.namedItem("cardNumber")?.value.trim();
    const expiry = transactionForm.elements.namedItem("expiry")?.value.trim();
    const cvv = transactionForm.elements.namedItem("cvv")?.value.trim();
    const billingAddress = transactionForm.elements.namedItem("billingAddress")?.value.trim();
    const country = transactionForm.elements.namedItem("country")?.value.trim();
    const termsChecked = transactionForm.elements.namedItem("terms")?.checked;
    const plan = transactionForm.elements.namedItem("plan")?.value;
    const amount = transactionForm.elements.namedItem("amount")?.value;

    const cardNumber = (cardNumberRaw || "").replace(/\D/g, "");

    if (!fullName || !email || !phone || !cardholder || !billingAddress || !country) {
      setStatus("Please complete all required fields.", "error");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setStatus("Please enter a valid email address.", "error");
      return;
    }

    if (cardNumber.length !== 16) {
      setStatus("Card number must contain 16 digits.", "error");
      return;
    }

    if (!isExpiryValid(expiry)) {
      setStatus("Card expiry date is invalid or already expired.", "error");
      return;
    }

    if (!/^\d{3,4}$/.test(cvv || "")) {
      setStatus("CVV must contain 3 or 4 digits.", "error");
      return;
    }

    if (!termsChecked) {
      setStatus("You must agree to the terms before continuing.", "error");
      return;
    }

    const transactionId = `TX-${Date.now().toString().slice(-10)}`;
    const transactionRecord = {
      transactionId,
      plan,
      amount,
      fullName,
      email,
      phone,
      country,
      createdAt: new Date().toISOString(),
    };

    const existingTransactions = JSON.parse(localStorage.getItem("adela_transactions") || "[]");
    existingTransactions.push(transactionRecord);
    localStorage.setItem("adela_transactions", JSON.stringify(existingTransactions));

    setStatus(`Transaction submitted. Confirmation ID: ${transactionId}`, "success");

    nextLink.href = `../create-service.html?plan=${encodeURIComponent(plan || "")}&tx=${encodeURIComponent(transactionId)}&paid=${encodeURIComponent(amount || "")}`;
    nextLink.classList.remove("is-hidden");

    transactionForm.reset();
  });
}
