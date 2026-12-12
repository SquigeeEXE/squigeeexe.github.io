(() => {
  const MOBILE_BREAKPOINT = 768;
  const isMobileViewport = () => window.innerWidth <= MOBILE_BREAKPOINT;
  const hasFineHoverPointer = () =>
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // --- Elements ---
  const windows = Array.from(document.querySelectorAll(".window"));
  const taskTabs = Array.from(document.querySelectorAll(".task-tab"));
  const startBtn = document.getElementById("start-btn");
  const startMenu = document.getElementById("start-menu");
  const soundToggle = document.getElementById("sound-toggle");
  const themeToggle = document.getElementById("theme-toggle");
  const trayClock = document.getElementById("tray-clock");

  // Lightbox elements
  const lightbox = document.getElementById("image-lightbox");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");
  const lightboxClose = document.getElementById("lightbox-close");

  // Project switcher elements
  const projectTabs = Array.from(document.querySelectorAll(".project-tab"));
  const projectCards = Array.from(document.querySelectorAll(".project-card"));
  const projectGrid = document.getElementById("project-grid");
  const singleNav = document.getElementById("project-single-nav");
  const projPrevBtn = document.getElementById("proj-prev-btn");
  const projNextBtn = document.getElementById("proj-next-btn");
  const projAllBtn = document.getElementById("proj-all-btn");
  const projectCounter = document.getElementById("project-counter");

  // Artwork thumbnails for lightbox cycling
  const thumbs = Array.from(document.querySelectorAll(".project-thumb"));

  // Custom cursor elements
  const cursorDot = document.querySelector(".cursor-dot");
  const cursorOutline = document.querySelector(".cursor-outline");

  // --- State ---
  let highestZ = 30;
  let soundEnabled = true;
  let audioCtx = null;
  let currentProjectIndex = "all";
  let currentLightboxIndex = 0;
  let lastFocusedBeforeLightbox = null;

  // --- Sound Effects (Web Audio API) ---
  function playTone(freq = 520, duration = 0.06, type = "sine") {
    if (!soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {
      // Ignore audio errors on restricted devices
    }
  }

  // --- Clock ---
  function updateClock() {
    if (!trayClock) return;
    const now = new Date();
    trayClock.textContent = now.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit"
    });
  }
  updateClock();
  setInterval(updateClock, 15000);

  // --- Theme & Sound Toggles ---
  function setTheme(dark) {
    if (dark) {
      document.documentElement.setAttribute("data-theme", "dark");
      if (themeToggle) themeToggle.textContent = "☀️ Light";
    } else {
      document.documentElement.removeAttribute("data-theme");
      if (themeToggle) themeToggle.textContent = "🌙 Dark";
    }
    try {
      localStorage.setItem("squigee-theme", dark ? "dark" : "light");
    } catch (_) {}
  }

  try {
    const savedTheme = localStorage.getItem("squigee-theme");
    if (savedTheme === "dark") {
      setTheme(true);
    } else if (!savedTheme && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setTheme(true);
    }
  } catch (_) {}

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      setTheme(!isDark);
      playTone(640, 0.07, "triangle");
    });
  }

  if (soundToggle) {
    soundToggle.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      soundToggle.textContent = soundEnabled ? "🔊 Sound" : "🔇 Muted";
      if (soundEnabled) playTone(700, 0.07, "sine");
    });
  }

  // --- Taskbar & Window Management ---
  function syncTaskbar() {
    const activeWin = getTopmostVisibleWindow();
    taskTabs.forEach((tab) => {
      const winId = tab.getAttribute("data-task");
      const winEl = document.getElementById(winId);
      const isVisible = winEl && !winEl.classList.contains("hidden");
      tab.classList.toggle("hidden", !isVisible);
      tab.classList.toggle("active", Boolean(activeWin && activeWin.id === winId));
    });
  }

  function getTopmostVisibleWindow() {
    let topWin = null;
    let maxZ = -1;
    windows.forEach((win) => {
      if (win.classList.contains("hidden")) return;
      const z = parseInt(window.getComputedStyle(win).zIndex, 10) || 0;
      if (z >= maxZ) {
        maxZ = z;
        topWin = win;
      }
    });
    return topWin;
  }

  function focusWindow(winEl) {
    if (!winEl) return;
    highestZ += 1;
    winEl.style.zIndex = String(highestZ);
    syncTaskbar();
  }

  function clampWindowToViewport(winEl) {
    if (!winEl || winEl.classList.contains("hidden") || isMobileViewport()) return;
    const rect = winEl.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - 56 - rect.height);
    const currentLeft = parseFloat(winEl.style.left);
    const currentTop = parseFloat(winEl.style.top);
    if (!Number.isNaN(currentLeft)) {
      winEl.style.left = `${Math.min(Math.max(8, currentLeft), maxLeft)}px`;
    }
    if (!Number.isNaN(currentTop)) {
      winEl.style.top = `${Math.min(Math.max(8, currentTop), maxTop)}px`;
    }
  }

  function openWindow(winId) {
    const winEl = document.getElementById(winId);
    if (!winEl) return;
    winEl.classList.remove("hidden");
    clampWindowToViewport(winEl);
    focusWindow(winEl);
    closeStartMenu();
    playTone(580, 0.06, "sine");
  }

  function closeWindow(winId) {
    const winEl = document.getElementById(winId);
    if (!winEl) return;
    winEl.classList.add("hidden");
    winEl.classList.remove("maximized");
    syncTaskbar();
    playTone(360, 0.06, "sine");
  }

  function minimizeWindow(winId) {
    const winEl = document.getElementById(winId);
    if (!winEl) return;
    winEl.classList.add("hidden");
    syncTaskbar();
    playTone(420, 0.05, "sine");
  }

  function toggleMaximizeWindow(winId) {
    const winEl = document.getElementById(winId);
    if (!winEl) return;
    winEl.classList.toggle("maximized");
    focusWindow(winEl);
    playTone(620, 0.06, "triangle");
  }

  // Open triggers (desktop icons, start items, quick-action buttons)
  document.addEventListener("click", (e) => {
    const openTrigger = e.target.closest("[data-open]");
    if (openTrigger) {
      const targetId = openTrigger.getAttribute("data-open");
      openWindow(targetId);
      return;
    }

    const winControl = e.target.closest(".win-btn[data-action][data-win]");
    if (winControl) {
      const action = winControl.getAttribute("data-action");
      const winId = winControl.getAttribute("data-win");
      if (action === "close") closeWindow(winId);
      else if (action === "minimize") minimizeWindow(winId);
      else if (action === "maximize") toggleMaximizeWindow(winId);
      return;
    }

    const taskTab = e.target.closest(".task-tab[data-task]");
    if (taskTab) {
      const winId = taskTab.getAttribute("data-task");
      const winEl = document.getElementById(winId);
      if (!winEl) return;
      const isTop = getTopmostVisibleWindow() === winEl;
      if (!winEl.classList.contains("hidden") && isTop) {
        minimizeWindow(winId);
      } else {
        openWindow(winId);
      }
      return;
    }

    // Close start menu when clicking outside
    if (startMenu && !startMenu.classList.contains("hidden")) {
      const clickedStartBtn = e.target.closest("#start-btn");
      const clickedInsideMenu = e.target.closest("#start-menu");
      if (!clickedStartBtn && !clickedInsideMenu) {
        closeStartMenu();
      }
    }
  });

  windows.forEach((win) => {
    win.addEventListener("pointerdown", () => focusWindow(win));
  });

  // --- Start Menu ---
  function closeStartMenu() {
    if (startMenu) startMenu.classList.add("hidden");
  }

  if (startBtn && startMenu) {
    startBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      startMenu.classList.toggle("hidden");
      playTone(500, 0.05, "sine");
    });
  }

  // --- Pointer Dragging for Windows (Desktop & Tablet) ---
  let dragState = null;

  document.addEventListener("pointerdown", (e) => {
    if (isMobileViewport()) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest(".win-btn")) return;

    const titlebar = e.target.closest(".window-titlebar[data-drag-target]");
    if (!titlebar) return;

    const winId = titlebar.getAttribute("data-drag-target");
    const winEl = document.getElementById(winId);
    if (!winEl || winEl.classList.contains("maximized")) return;

    focusWindow(winEl);
    const rect = winEl.getBoundingClientRect();
    dragState = {
      winEl,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: rect.left,
      origTop: rect.top,
      width: rect.width,
      height: rect.height
    };
  });

  document.addEventListener("pointermove", (e) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const maxLeft = Math.max(8, window.innerWidth - dragState.width - 8);
    const maxTop = Math.max(8, window.innerHeight - 56 - dragState.height);
    const nextLeft = Math.min(Math.max(8, dragState.origLeft + dx), maxLeft);
    const nextTop = Math.min(Math.max(8, dragState.origTop + dy), maxTop);

    dragState.winEl.style.left = `${nextLeft}px`;
    dragState.winEl.style.top = `${nextTop}px`;
  });

  function endDrag() {
    dragState = null;
  }

  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);

  window.addEventListener("resize", () => {
    windows.forEach((win) => clampWindowToViewport(win));
  });

  // --- Project Switcher & Single-Project Focus ---
  function renderProjectView(selection) {
    currentProjectIndex = selection;

    projectTabs.forEach((tab) => {
      tab.classList.toggle("active", tab.getAttribute("data-project-index") === String(selection));
    });

    if (selection === "all") {
      projectCards.forEach((card) => {
        card.style.display = "";
      });
      if (projectGrid) projectGrid.classList.remove("single-view");
      if (singleNav) singleNav.hidden = true;
      return;
    }

    const idx = Number(selection);
    const total = projectCards.length;
    const validIdx = Number.isNaN(idx) ? 0 : ((idx % total) + total) % total;
    currentProjectIndex = validIdx;

    projectCards.forEach((card) => {
      const itemIdx = Number(card.getAttribute("data-project-item"));
      card.style.display = itemIdx === validIdx ? "" : "none";
    });

    if (projectGrid) projectGrid.classList.add("single-view");
    if (singleNav) singleNav.hidden = false;
    if (projectCounter) projectCounter.textContent = `${validIdx + 1} / ${total}`;
  }

  projectTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const val = tab.getAttribute("data-project-index");
      renderProjectView(val === "all" ? "all" : Number(val));
      playTone(540, 0.05, "sine");
    });
  });

  if (projPrevBtn) {
    projPrevBtn.addEventListener("click", () => {
      const base = currentProjectIndex === "all" ? 0 : currentProjectIndex;
      renderProjectView(base - 1);
      playTone(480, 0.05, "sine");
    });
  }

  if (projNextBtn) {
    projNextBtn.addEventListener("click", () => {
      const base = currentProjectIndex === "all" ? 0 : currentProjectIndex;
      renderProjectView(base + 1);
      playTone(560, 0.05, "sine");
    });
  }

  if (projAllBtn) {
    projAllBtn.addEventListener("click", () => {
      renderProjectView("all");
      playTone(520, 0.05, "sine");
    });
  }

  // --- Full-Size Image Lightbox ---
  function setModalScrollLock(locked) {
    document.body.classList.toggle("modal-open", locked);
  }

  function showLightboxArtwork(index) {
    if (!thumbs.length || !lightbox || !lightboxImg) return;
    const total = thumbs.length;
    currentLightboxIndex = ((index % total) + total) % total;
    const thumb = thumbs[currentLightboxIndex];
    const fullSrc = thumb.getAttribute("data-full-src") || thumb.getAttribute("src") || "";
    const title = thumb.getAttribute("data-title") || thumb.getAttribute("alt") || "Artwork Preview";

    lightboxImg.src = fullSrc;
    lightboxImg.alt = title;
    if (lightboxTitle) lightboxTitle.textContent = `${title} (${currentLightboxIndex + 1} / ${total})`;
  }

  function openLightbox(index) {
    if (!lightbox) return;
    lastFocusedBeforeLightbox = document.activeElement;
    showLightboxArtwork(index);
    lightbox.classList.remove("hidden");
    setModalScrollLock(true);
    if (lightboxClose) lightboxClose.focus();
    playTone(650, 0.06, "triangle");
  }

  function closeLightbox() {
    if (!lightbox || lightbox.classList.contains("hidden")) return;
    lightbox.classList.add("hidden");
    setModalScrollLock(false);
    if (lightboxImg) lightboxImg.src = "";
    if (lastFocusedBeforeLightbox && typeof lastFocusedBeforeLightbox.focus === "function") {
      lastFocusedBeforeLightbox.focus();
    }
    lastFocusedBeforeLightbox = null;
    playTone(380, 0.05, "sine");
  }

  thumbs.forEach((thumb, idx) => {
    thumb.addEventListener("click", () => openLightbox(idx));
  });

  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", () => {
      showLightboxArtwork(currentLightboxIndex - 1);
      playTone(500, 0.05, "sine");
    });
  }

  if (lightboxNext) {
    lightboxNext.addEventListener("click", () => {
      showLightboxArtwork(currentLightboxIndex + 1);
      playTone(580, 0.05, "sine");
    });
  }

  if (lightboxClose) {
    lightboxClose.addEventListener("click", closeLightbox);
  }

  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (!lightbox || lightbox.classList.contains("hidden")) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowLeft") showLightboxArtwork(currentLightboxIndex - 1);
    else if (e.key === "ArrowRight") showLightboxArtwork(currentLightboxIndex + 1);
  });

  // --- Custom Cursor (Fine Hover Devices Only) ---
  if (cursorDot && cursorOutline && hasFineHoverPointer()) {
    let mouseX = -100;
    let mouseY = -100;
    let outlineX = -100;
    let outlineY = -100;

    document.addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      cursorDot.style.left = `${mouseX}px`;
      cursorDot.style.top = `${mouseY}px`;
    });

    const hoverTargets = "a, button, .project-thumb, .window-titlebar";
    document.addEventListener("pointerover", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (e.target.closest(hoverTargets)) {
        cursorOutline.classList.add("hover");
      }
    });

    document.addEventListener("pointerout", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (e.target.closest(hoverTargets)) {
        cursorOutline.classList.remove("hover");
      }
    });

    function animateOutline() {
      outlineX += (mouseX - outlineX) * 0.22;
      outlineY += (mouseY - outlineY) * 0.22;
      cursorOutline.style.left = `${outlineX}px`;
      cursorOutline.style.top = `${outlineY}px`;
      requestAnimationFrame(animateOutline);
    }
    requestAnimationFrame(animateOutline);
  }
})();
