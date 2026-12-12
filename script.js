document.addEventListener("DOMContentLoaded", () => {
  // 1. Custom Cursor
  const cursorDot = document.querySelector(".cursor-dot");
  const cursorOutline = document.querySelector(".cursor-outline");

  if (cursorDot && cursorOutline) {
    window.addEventListener("mousemove", (e) => {
      const posX = e.clientX;
      const posY = e.clientY;
      cursorDot.style.left = `${posX}px`;
      cursorDot.style.top = `${posY}px`;
      cursorOutline.animate(
        { left: `${posX}px`, top: `${posY}px` },
        { duration: 280, fill: "forwards" }
      );
    });

    document.querySelectorAll("a, button, .window-titlebar").forEach((el) => {
      el.addEventListener("mouseenter", () => cursorOutline.classList.add("hover"));
      el.addEventListener("mouseleave", () => cursorOutline.classList.remove("hover"));
    });
  }

  // 2. Window Management (Open, Focus, Minimize, Maximize, Close)
  let highestZ = 10;
  const windows = document.querySelectorAll(".window");
  const taskTabs = document.querySelectorAll(".task-tab");
  const startMenu = document.getElementById("start-menu");
  const startBtn = document.getElementById("start-btn");

  function focusWindow(winId) {
    const targetWin = document.getElementById(winId);
    if (!targetWin) return;
    highestZ += 1;
    targetWin.style.zIndex = highestZ;

    taskTabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.task === winId);
    });
  }

  function openWindow(winId) {
    const targetWin = document.getElementById(winId);
    const targetTab = document.querySelector(`.task-tab[data-task="${winId}"]`);
    if (!targetWin) return;

    targetWin.classList.remove("hidden");
    if (targetTab) targetTab.classList.remove("hidden");
    focusWindow(winId);
    if (startMenu) startMenu.classList.add("hidden");
  }

  // Open triggers (Desktop icons, Start menu items, inside-window buttons)
  document.querySelectorAll("[data-open]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      openWindow(trigger.dataset.open);
    });
  });

  // Bring clicked window to front
  windows.forEach((win) => {
    win.addEventListener("mousedown", () => focusWindow(win.id));
  });

  // Minimize, Maximize, Close buttons
  document.querySelectorAll(".win-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const winId = btn.dataset.win;
      const action = btn.dataset.action;
      if (!winId || !action) return;

      const targetWin = document.getElementById(winId);
      const targetTab = document.querySelector(`.task-tab[data-task="${winId}"]`);
      if (!targetWin) return;

      if (action === "minimize") {
        targetWin.classList.add("hidden");
        if (targetTab) targetTab.classList.remove("active");
      } else if (action === "maximize") {
        targetWin.classList.toggle("maximized");
        focusWindow(winId);
      } else if (action === "close") {
        targetWin.classList.add("hidden");
        targetWin.classList.remove("maximized");
        if (targetTab) {
          targetTab.classList.add("hidden");
          targetTab.classList.remove("active");
        }
      }
    });
  });

  // Taskbar tab click toggles minimize/restore
  taskTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const winId = tab.dataset.task;
      const targetWin = document.getElementById(winId);
      if (!targetWin) return;

      if (targetWin.classList.contains("hidden")) {
        openWindow(winId);
      } else if (Number(targetWin.style.zIndex) === highestZ) {
        targetWin.classList.add("hidden");
        tab.classList.remove("active");
      } else {
        focusWindow(winId);
      }
    });
  });

  // 3. Draggable Windows via Titlebar
  let activeDragWin = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  document.querySelectorAll(".window-titlebar").forEach((bar) => {
    bar.addEventListener("mousedown", (e) => {
      if (e.target.closest(".win-btn")) return;
      const winId = bar.dataset.dragTarget;
      const win = document.getElementById(winId);
      if (!win || win.classList.contains("maximized")) return;

      activeDragWin = win;
      focusWindow(winId);
      dragOffsetX = e.clientX - win.offsetLeft;
      dragOffsetY = e.clientY - win.offsetTop;
    });
  });

  window.addEventListener("mousemove", (e) => {
    if (!activeDragWin) return;
    const maxX = window.innerWidth - 120;
    const maxY = window.innerHeight - 90;
    const nextLeft = Math.max(0, Math.min(e.clientX - dragOffsetX, maxX));
    const nextTop = Math.max(0, Math.min(e.clientY - dragOffsetY, maxY));

    activeDragWin.style.left = `${nextLeft}px`;
    activeDragWin.style.top = `${nextTop}px`;
  });

  window.addEventListener("mouseup", () => {
    activeDragWin = null;
  });

  // 4. Start Menu & Live System Tray Clock
  if (startBtn && startMenu) {
    startBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      startMenu.classList.toggle("hidden");
    });

    document.addEventListener("click", (e) => {
      if (!startMenu.contains(e.target) && e.target !== startBtn) {
        startMenu.classList.add("hidden");
      }
    });
  }

  const clockEl = document.getElementById("tray-clock");
  function updateClock() {
    if (!clockEl) return;
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  updateClock();
  setInterval(updateClock, 15000);

  // 5. Light & Dark Mode Toggle
  const themeToggle = document.getElementById("theme-toggle");
  const rootElement = document.documentElement;

  function getSavedTheme() {
    try {
      return localStorage.getItem("theme");
    } catch (err) {
      return null;
    }
  }

  function setSavedTheme(val) {
    try {
      localStorage.setItem("theme", val);
    } catch (err) {}
  }

  if (getSavedTheme() === "dark") {
    rootElement.setAttribute("data-theme", "dark");
    if (themeToggle) themeToggle.textContent = "☀️ Light";
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const isDark = rootElement.getAttribute("data-theme") === "dark";
      if (isDark) {
        rootElement.removeAttribute("data-theme");
        setSavedTheme("light");
        themeToggle.textContent = "🌙 Dark";
      } else {
        rootElement.setAttribute("data-theme", "dark");
        setSavedTheme("dark");
        themeToggle.textContent = "☀️ Light";
      }
    });
  }

  // 6. Web Audio Click & Window Sound Effects
  const soundToggle = document.getElementById("sound-toggle");
  let audioCtx = null;
  let soundEnabled = true;

  try {
    const savedSound = localStorage.getItem("soundEnabled");
    if (savedSound === "false") {
      soundEnabled = false;
      if (soundToggle) soundToggle.textContent = "🔇 Muted";
    }
  } catch (err) {}

  function ensureAudioContext() {
    if (!soundEnabled) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", volume = 0.06, slideToFreq = null) {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  const sfx = {
    click: () => playTone(640, 0.045, "triangle", 0.05, 420),
    open: () => playTone(440, 0.09, "sine", 0.06, 660),
    minimize: () => playTone(520, 0.08, "sine", 0.05, 310),
    close: () => playTone(360, 0.09, "triangle", 0.05, 190)
  };

  if (soundToggle) {
    soundToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      soundEnabled = !soundEnabled;
      soundToggle.textContent = soundEnabled ? "🔊 Sound" : "🔇 Muted";
      try {
        localStorage.setItem("soundEnabled", String(soundEnabled));
      } catch (err) {}
      if (soundEnabled) {
        sfx.click();
      }
    });
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("#sound-toggle")) return;
    if (e.target.closest("button, .desktop-icon, .task-tab, .start-item, .btn")) {
      sfx.click();
    }
  });

  // 7. Project Switcher & Full-Size Lightbox
  const projectGrid = document.getElementById("project-grid");
  const switcher = document.getElementById("project-switcher");
  const singleNav = document.getElementById("project-single-nav");
  const counterEl = document.getElementById("project-counter");
  const prevProjBtn = document.getElementById("proj-prev-btn");
  const nextProjBtn = document.getElementById("proj-next-btn");
  const allProjBtn = document.getElementById("proj-all-btn");

  const lightbox = document.getElementById("image-lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");

  if (!projectGrid) return;

  const cards = Array.from(projectGrid.querySelectorAll("[data-project-item]"));
  const tabs = switcher ? Array.from(switcher.querySelectorAll("[data-project-index]")) : [];
  const artThumbs = Array.from(projectGrid.querySelectorAll(".project-thumb"));

  let activeIndex = "all";
  let lightboxArtIndex = -1;

  function setActiveTab(targetVal) {
    tabs.forEach((tab) => {
      tab.classList.toggle("active", tab.getAttribute("data-project-index") === String(targetVal));
    });
  }

  function showProject(indexOrAll) {
    if (indexOrAll === "all") {
      activeIndex = "all";
      projectGrid.classList.remove("single-view");
      cards.forEach((card) => {
        card.style.display = "";
      });
      if (singleNav) singleNav.hidden = true;
      setActiveTab("all");
      return;
    }

    const numericIndex = Number(indexOrAll);
    if (Number.isNaN(numericIndex) || numericIndex < 0 || numericIndex >= cards.length) return;

    activeIndex = numericIndex;
    projectGrid.classList.add("single-view");
    cards.forEach((card, idx) => {
      card.style.display = idx === numericIndex ? "" : "none";
    });

    if (singleNav) singleNav.hidden = false;
    if (counterEl) counterEl.textContent = `${numericIndex + 1} / ${cards.length}`;
    setActiveTab(numericIndex);
  }

  function openLightboxByArtIndex(idx) {
    if (!lightbox || !lightboxImg || artThumbs.length === 0) return;
    const wrapped = ((idx % artThumbs.length) + artThumbs.length) % artThumbs.length;
    lightboxArtIndex = wrapped;
    const thumb = artThumbs[wrapped];
    const fullSrc = thumb.getAttribute("data-full-src") || thumb.getAttribute("src");
    const title = thumb.getAttribute("data-title") || thumb.getAttribute("alt") || "Artwork Preview";

    lightboxImg.src = fullSrc;
    lightboxImg.alt = title;
    if (lightboxTitle) {
      lightboxTitle.textContent = `${title} (${wrapped + 1} / ${artThumbs.length})`;
    }
    lightbox.classList.remove("hidden");
  }

  function closeLightbox() {
    if (!lightbox || !lightboxImg) return;
    lightbox.classList.add("hidden");
    lightboxImg.src = "";
    lightboxArtIndex = -1;
  }

  if (switcher) {
    switcher.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-project-index]");
      if (!tab) return;
      showProject(tab.getAttribute("data-project-index"));
    });
  }

  if (allProjBtn) {
    allProjBtn.addEventListener("click", () => showProject("all"));
  }

  if (prevProjBtn) {
    prevProjBtn.addEventListener("click", () => {
      if (typeof activeIndex === "number") {
        const nextIdx = (activeIndex - 1 + cards.length) % cards.length;
        showProject(nextIdx);
      }
    });
  }

  if (nextProjBtn) {
    nextProjBtn.addEventListener("click", () => {
      if (typeof activeIndex === "number") {
        const nextIdx = (activeIndex + 1) % cards.length;
        showProject(nextIdx);
      }
    });
  }

  if (lightboxClose) {
    lightboxClose.addEventListener("click", (event) => {
      event.stopPropagation();
      closeLightbox();
    });
  }

  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", (event) => {
      event.stopPropagation();
      if (lightboxArtIndex !== -1) openLightboxByArtIndex(lightboxArtIndex - 1);
    });
  }

  if (lightboxNext) {
    lightboxNext.addEventListener("click", (event) => {
      event.stopPropagation();
      if (lightboxArtIndex !== -1) openLightboxByArtIndex(lightboxArtIndex + 1);
    });
  }

  if (lightbox) {
    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });
  }

  projectGrid.addEventListener("click", (event) => {
    const thumb = event.target.closest(".project-thumb");
    if (!thumb) return;
    const idx = artThumbs.indexOf(thumb);
    if (idx !== -1) {
      openLightboxByArtIndex(idx);
    }
  });

  document.addEventListener("keydown", (event) => {
    const isLightboxOpen = lightbox && !lightbox.classList.contains("hidden");
    if (!isLightboxOpen) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft" && lightboxArtIndex !== -1) openLightboxByArtIndex(lightboxArtIndex - 1);
    if (event.key === "ArrowRight" && lightboxArtIndex !== -1) openLightboxByArtIndex(lightboxArtIndex + 1);
  });
});
