/* Interactive pieces that talk to the 3D stage (js/paper-scene.js) by
   changing data-shape / data-chapter on the page:
     1. the visitor's business name folded out of paper
     2. the page-count price calculator
     3. the project form, where each answer changes the object
     4. paper sounds (off until the visitor turns them on)
   What was typed or chosen on the home page is carried to the form through
   sessionStorage, so it never appears in a link. */
document.addEventListener("DOMContentLoaded", function () {
  var STORE = "eks-draft";
  var EXTRA_PAGE = 70; /* price of each page after the first */

  function t(key) { return i18nGet(i18nCurrentLang(), key) || ""; }
  function draft() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function keep(values) {
    var d = draft();
    Object.keys(values).forEach(function (k) { d[k] = values[k]; });
    try { sessionStorage.setItem(STORE, JSON.stringify(d)); } catch (e) { /* private mode */ }
  }

  /* Letters need the page font first, including the right alphabet */
  function spell(el, text) {
    el.dataset.wanted = text;
    var ready = document.fonts && document.fonts.load ? document.fonts.load("850 100px Geologica", text) : Promise.resolve();
    ready.catch(function () {}).then(function () {
      if (el.dataset.wanted === text) el.dataset.shape = "text:" + text;
    });
  }

  /* ---- 1. Business name ---- */
  var sign = document.querySelector("[data-sign]");
  if (sign) {
    var signInput = sign.querySelector("[data-sign-input]"), timer = 0;
    var show = function () {
      sign.querySelector("[data-sign-form]").dataset.name = signInput.value.trim() || t("sign.hello"); /* shown as plain type without WebGL */
      spell(sign, signInput.value.trim() || t("sign.hello"));
    };
    signInput.value = draft().company || "";
    show();
    signInput.addEventListener("input", function () {
      keep({ company: signInput.value.trim() });
      clearTimeout(timer);
      timer = setTimeout(show, 260);
    });
    document.addEventListener("i18nchange", show);
    sign.querySelector("[data-sign-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!signInput.value.trim()) return signInput.focus();
      window.location.href = "start-a-project.html";
    });
  }

  /* ---- 2. Calculator ---- */
  var calc = document.querySelector("[data-calc]");
  if (calc) {
    var range = calc.querySelector("[data-calc-range]");
    var update = function () {
      var first = document.querySelector('[data-pricing-plan="plan1"] [data-price-value]');
      var base = parseInt((first ? first.textContent : "").replace(/\D/g, ""), 10) || 300;
      var n = +range.value;
      calc.querySelector("[data-calc-pages]").textContent = n;
      calc.querySelector("[data-calc-price]").textContent = "$" + (base + EXTRA_PAGE * (n - 1)).toLocaleString("en-US");
      calc.dataset.shape = "pages:" + n;
      return base + EXTRA_PAGE * (n - 1);
    };
    range.addEventListener("input", update);
    update();
    calc.querySelector("[data-calc-cta]").addEventListener("click", function () {
      keep({ pages: +range.value, price: update() });
    });
  }

  /* ---- 3. Project form ---- */
  var stage = document.querySelector("[data-form-stage]");
  var form = document.querySelector("[data-project-form]");
  if (stage && form) {
    var set = function (shape, chapter) { stage.dataset.wanted = ""; stage.dataset.shape = shape; stage.dataset.chapter = chapter; };
    var word = function (input, chapter, empty) {
      stage.dataset.chapter = chapter;
      var v = input.value.trim().slice(0, 24);
      if (v) spell(stage, v); else set(empty, chapter);
    };
    var SERVICES = { "Website": ["phone", "mint"], "Web Application": ["bars", "mint"], "E-commerce": ["bag", "coral"], "UI/UX": ["pencil", "paper"], "Branding": ["swatches", "paper"], "AI Integration": ["spark", "indigo"], "Other": ["logo", "plum"] };
    var FIELDS = {
      "field-name": function (el) { word(el, "teal", "logo"); },
      "field-email": function () { set("envelope", "coral"); },
      "field-company": function (el) { word(el, "indigo", "bag"); },
      "field-website": function () { set("browser", "mint"); },
      "field-need": function () { set("pencil", "paper"); },
      "field-budget": function () { set("coins", "teal"); },
      "field-message": function () { set("bubble", "plum"); },
    };
    var wait = 0;
    form.addEventListener("focusin", function (e) { if (FIELDS[e.target.id]) FIELDS[e.target.id](e.target); });
    form.addEventListener("input", function (e) {
      if (e.target.id !== "field-name" && e.target.id !== "field-company") return;
      clearTimeout(wait);
      wait = setTimeout(function () { FIELDS[e.target.id](e.target); }, 260);
    });
    form.addEventListener("change", function (e) {
      if (e.target.name === "Service" && e.target.checked) set.apply(null, SERVICES[e.target.value]);
    });
    form.addEventListener("formsending", function () { set("envelope", "coral"); });
    form.addEventListener("formsent", function () {
      set("plane", "coral");
      try { sessionStorage.removeItem(STORE); } catch (e) { /* ignore */ }
    });

    /* Bring over what was chosen on the home page */
    var d = draft();
    if (d.company) {
      form.querySelector("#field-company").value = d.company;
      stage.dataset.chapter = "indigo";
      spell(stage, d.company);
    }
    if (d.pages) {
      form.querySelector("#field-need").value = t("calc.need") + d.pages;
      form.querySelector('[name="Service"][value="Website"]').checked = true;
      form.querySelector("#field-budget").value = d.price < 500 ? "Under $500" : d.price <= 1000 ? "$500–$1,000" : "$1,000–$2,500";
    }
  }

  /* ---- 4. Sound: short filtered noise grains, no audio files ---- */
  var toggle = document.querySelector("[data-sound-toggle]");
  if (toggle && (window.AudioContext || window.webkitAudioContext)) {
    var ctx = null, noise = null, on = false;
    var grain = function (at, freq, len, gain) {
      var src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), vol = ctx.createGain();
      src.buffer = noise; src.playbackRate.value = 0.8 + Math.random() * 0.5;
      band.type = "bandpass"; band.frequency.value = freq; band.Q.value = 0.9;
      vol.gain.setValueAtTime(0.0001, at);
      vol.gain.exponentialRampToValueAtTime(gain, at + len * 0.25);
      vol.gain.exponentialRampToValueAtTime(0.0001, at + len);
      src.connect(band); band.connect(vol); vol.connect(ctx.destination);
      src.start(at, Math.random()); src.stop(at + len + 0.02);
    };
    var rustle = function (seconds, level) {
      if (!on || document.hidden) return;
      var now = ctx.currentTime, n = Math.round(seconds * 26);
      for (var i = 0; i < n; i++) {
        var p = i / n;
        grain(now + p * seconds, 1800 + Math.random() * 4200, 0.03 + Math.random() * 0.09, level * (0.25 + Math.sin(p * Math.PI)) * (0.4 + Math.random() * 0.6));
      }
    };
    toggle.addEventListener("click", function () {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        var data = noise.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      on = !on;
      if (on) ctx.resume();
      toggle.setAttribute("aria-pressed", String(on));
      rustle(0.7, 0.09);
    });
    window.addEventListener("paperfold", function (e) { rustle(e.detail.span * 1.2, 0.07); });
    window.addEventListener("paperburst", function () { rustle(1.1, 0.12); });
  } else if (toggle) toggle.hidden = true;
});
