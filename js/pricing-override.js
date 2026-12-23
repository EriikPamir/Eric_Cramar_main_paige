/* Applies admin-set price/name overrides from data/pricing.json on top of
   the static defaults already in the markup. If the file is missing or a
   plan/field isn't set, the static text in index.html is left untouched.
   A value identical to the built-in English text is not an override, so
   the translated plan names stay translated. */
document.addEventListener("DOMContentLoaded", function () {
  var data = null;

  function put(el, value) {
    if (!el || !value) return;
    var key = el.getAttribute("data-i18n");
    if (key && window.I18N && window.I18N.en[key] === value) return;
    el.textContent = value;
  }

  function apply() {
    if (!data) return;
    Object.keys(data).forEach(function (planKey) {
      var card = document.querySelector('[data-pricing-plan="' + planKey + '"]');
      if (!card) return;
      var plan = data[planKey] || {};
      put(card.querySelector("[data-plan-name]"), plan.name);
      put(card.querySelector("[data-price-value]"), plan.price);
    });
  }

  document.addEventListener("i18nchange", apply);

  fetch("data/pricing.json", { cache: "no-store" })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (json) {
      data = json;
      apply();
    })
    .catch(function () { /* keep static defaults */ });
});
