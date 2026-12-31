(function () {
  window.CD_MANUAL_LANGS = window.CD_MANUAL_LANGS || {};

  const SUPPORTED = ["es", "en", "it", "fr", "de"];
  const langSelect = document.getElementById("lang-select");
  const tocEl = document.getElementById("toc");
  const bodyEl = document.getElementById("manual-body");
  const searchInput = document.getElementById("search-input");
  const searchClear = document.getElementById("search-clear");
  const searchStatus = document.getElementById("search-status");
  const themeToggle = document.getElementById("theme-toggle");
  const iconSun = document.getElementById("icon-sun");
  const iconMoon = document.getElementById("icon-moon");
  const printBtn = document.getElementById("print-btn");
  const menuToggle = document.getElementById("menu-toggle");
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");

  let currentLang = "es";

  function detectInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get("lang") || "").toLowerCase();
    if (SUPPORTED.includes(q)) return q;
    const saved = (localStorage.getItem("cd-remote-manual-lang") || "").toLowerCase();
    if (SUPPORTED.includes(saved)) return saved;
    const nav = (navigator.language || "es").slice(0, 2).toLowerCase();
    return SUPPORTED.includes(nav) ? nav : "en";
  }

  function applyTheme(dark) {
    document.documentElement.classList.toggle("dark", dark);
    iconSun.classList.toggle("hidden", !dark);
    iconMoon.classList.toggle("hidden", dark);
    localStorage.setItem("cd-remote-manual-theme", dark ? "dark" : "light");
  }

  function initTheme() {
    const saved = localStorage.getItem("cd-remote-manual-theme");
    if (saved === "dark" || saved === "light") {
      applyTheme(saved === "dark");
    } else {
      applyTheme(window.matchMedia("(prefers-color-scheme: dark)").matches);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderManual(lang) {
    const data = window.CD_MANUAL_LANGS[lang] || window.CD_MANUAL_LANGS.es;
    if (!data) return;
    currentLang = lang;
    document.documentElement.lang = lang;
    document.title = data.pageTitle;
    langSelect.value = lang;
    localStorage.setItem("cd-remote-manual-lang", lang);

    document.getElementById("ui-manual-badge").textContent = data.badge;
    document.getElementById("ui-toc-title").textContent = data.tocTitle;
    document.getElementById("ui-hero-eyebrow").textContent = data.heroEyebrow;
    document.getElementById("ui-hero-title").textContent = data.heroTitle;
    document.getElementById("ui-hero-subtitle").textContent = data.heroSubtitle;
    document.getElementById("ui-footer-text").textContent = data.footerText;
    searchInput.placeholder = data.searchPlaceholder;
    printBtn.title = data.printTooltip;
    themeToggle.title = data.themeTooltip;

    // Render TOC
    tocEl.innerHTML = data.chapters
      .map(
        (ch, idx) =>
          `<a href="#${escapeHtml(ch.id)}" data-target="${escapeHtml(ch.id)}"><span class="toc-num">${String(
            idx + 1
          ).padStart(2, "0")}</span><span>${escapeHtml(ch.title)}</span></a>`
      )
      .join("");

    // Render chapters
    const captures = window.CD_MANUAL_CAPTURES || {};
    bodyEl.innerHTML = data.chapters
      .map((ch, idx) => {
        let html = ch.html;
        // Inject image captures wherever {{capture:ID|Caption}} appears
        html = html.replace(
          /\{\{capture:([a-z0-9_-]+)\|([^}]+)\}\}/gi,
          (_, capId, caption) => {
            const src = captures[capId] || "";
            if (!src) return "";
            const safeCaption = escapeHtml(caption.trim());
            const safeSrc = escapeHtml(src);
            return `<figure class="capture-figure"><div class="capture-stage"><button type="button" class="capture-zoom-btn" data-lightbox-src="${safeSrc}" data-lightbox-caption="${safeCaption}" aria-label="${safeCaption}"><img src="${safeSrc}" alt="${safeCaption}" loading="lazy" decoding="async" /></button></div><figcaption>${safeCaption}</figcaption></figure>`;
          }
        );
        return `<section class="chapter" id="${escapeHtml(ch.id)}" data-chapter-id="${escapeHtml(ch.id)}">
          <h2 class="chapter-title"><span class="chapter-num">${idx + 1}</span><span>${escapeHtml(ch.title)}</span></h2>
          ${html}
        </section>`;
      })
      .join("");

    // Close mobile sidebar on TOC link click
    tocEl.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        sidebar.classList.remove("open");
        backdrop.classList.add("hidden");
      });
    });

    applySearch();
    updateActiveToc();
  }

  function applySearch() {
    const q = searchInput.value.trim().toLowerCase();
    searchClear.classList.toggle("hidden", !q);
    const data = window.CD_MANUAL_LANGS[currentLang] || window.CD_MANUAL_LANGS.es;
    const chapters = bodyEl.querySelectorAll(".chapter");
    let visible = 0;

    chapters.forEach((sec) => {
      const match = !q || sec.textContent.toLowerCase().includes(q);
      sec.classList.toggle("hidden", !match);
      if (match) visible++;
    });

    if (q) {
      searchStatus.classList.remove("hidden");
      searchStatus.textContent = data.searchResults.replace("{{count}}", String(visible));
    } else {
      searchStatus.classList.add("hidden");
    }
  }

  function updateActiveToc() {
    const sections = Array.from(bodyEl.querySelectorAll(".chapter:not(.hidden)"));
    let activeId = sections[0] ? sections[0].id : null;
    for (const sec of sections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= 120) {
        activeId = sec.id;
      }
    }
    tocEl.querySelectorAll("a").forEach((a) => {
      a.classList.toggle("active", a.dataset.target === activeId);
    });
  }

  langSelect.addEventListener("change", (e) => {
    renderManual(e.target.value);
  });

  themeToggle.addEventListener("click", () => {
    applyTheme(!document.documentElement.classList.contains("dark"));
  });

  printBtn.addEventListener("click", () => window.print());

  searchInput.addEventListener("input", applySearch);
  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    applySearch();
    searchInput.focus();
  });

  menuToggle.addEventListener("click", () => {
    const open = sidebar.classList.toggle("open");
    backdrop.classList.toggle("hidden", !open);
  });
  backdrop.addEventListener("click", () => {
    sidebar.classList.remove("open");
    backdrop.classList.add("hidden");
  });

  const lightbox = document.getElementById("manual-lightbox");
  const lightboxImg = document.getElementById("manual-lightbox-img");
  const lightboxCaption = document.getElementById("manual-lightbox-caption");
  const lightboxCounter = document.getElementById("manual-lightbox-counter");
  const lightboxPrev = document.getElementById("manual-lightbox-prev");
  const lightboxNext = document.getElementById("manual-lightbox-next");
  let lightboxItems = [];
  let lightboxIndex = 0;

  function showLightboxAt(index) {
    if (!lightbox || !lightboxImg || !lightboxCaption || !lightboxItems.length) return;
    lightboxIndex = (index + lightboxItems.length) % lightboxItems.length;
    const btn = lightboxItems[lightboxIndex];
    const src = btn.getAttribute("data-lightbox-src") || "";
    const caption = btn.getAttribute("data-lightbox-caption") || "";
    lightboxImg.src = src;
    lightboxImg.alt = caption;
    lightboxCaption.textContent = caption;
    if (lightboxCounter) {
      lightboxCounter.textContent = `${lightboxIndex + 1} / ${lightboxItems.length}`;
    }
    lightbox.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (!lightbox || !lightboxImg) return;
    lightbox.classList.add("hidden");
    lightboxImg.src = "";
    document.body.style.overflow = "";
  }

  if (lightbox) {
    lightbox.querySelectorAll("[data-lightbox-close]").forEach((el) => {
      el.addEventListener("click", closeLightbox);
    });
  }

  if (lightboxPrev) lightboxPrev.addEventListener("click", () => showLightboxAt(lightboxIndex - 1));
  if (lightboxNext) lightboxNext.addEventListener("click", () => showLightboxAt(lightboxIndex + 1));

  bodyEl.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest(".capture-zoom-btn") : null;
    if (!btn) return;
    lightboxItems = Array.from(bodyEl.querySelectorAll(".chapter:not(.hidden) .capture-zoom-btn"));
    const idx = lightboxItems.indexOf(btn);
    if (idx !== -1) showLightboxAt(idx);
  });

  document.addEventListener("keydown", (e) => {
    if (!lightbox || lightbox.classList.contains("hidden")) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowLeft") showLightboxAt(lightboxIndex - 1);
    else if (e.key === "ArrowRight") showLightboxAt(lightboxIndex + 1);
  });

  window.addEventListener("scroll", updateActiveToc, { passive: true });

  initTheme();
  renderManual(detectInitialLang());
})();
