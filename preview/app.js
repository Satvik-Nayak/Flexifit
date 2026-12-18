const plans = {
  training: [
    ["Monday", "Strength session"],
    ["Wednesday", "Mobility session"],
    ["Friday", "Strength session"],
  ],
  meals: [
    ["Breakfast", "Meal and ingredients"],
    ["Lunch", "Meal and ingredients"],
    ["Dinner", "Meal and ingredients"],
  ],
};

const planContent = document.querySelector("#plan-content");
const buttons = document.querySelectorAll("[data-view]");

for (const button of buttons) {
  button.addEventListener("click", () => {
    const list = document.createElement("dl");
    for (const [label, description] of plans[button.dataset.view]) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = label;
      detail.textContent = description;
      row.append(term, detail);
      list.append(row);
    }
    planContent.replaceChildren(list);
    for (const option of buttons) {
      option.setAttribute("aria-pressed", String(option === button));
    }
  });
}
