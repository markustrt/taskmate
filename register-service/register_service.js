const planRoutes = {
  "basic-plan-btn": "plans/basic-plan.html",
  "standard-plan-btn": "plans/standard-plan.html",
  "premium-plan-btn": "plans/premium-plan.html",
};

Object.entries(planRoutes).forEach(([buttonId, targetPath]) => {
  const button = document.getElementById(buttonId);

  if (!button) {
    return;
  }

  button.addEventListener("click", () => {
    window.location.href = targetPath;
  });
});
