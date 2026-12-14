(() => {
  const MOBILE_BREAKPOINT = 768;
  const TASKBAR_HEIGHT = 48;
  const VIEWPORT_MARGIN = 8;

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

  // Lightbox
  const lightbox = document.getElementById("image-lightbox");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");
  const lightboxClose = document.getElementById("lightbox-close");

  // Project switcher
  const projectTabs = Array.from(document.querySelectorAll(".project-tab"));
  const projectCards = Array.from(document.querySelectorAll(".project-card"));
  const projectGrid = document.getElementById("project-grid");
  const singleNav = document.getElementById("project-single-nav");
  const projPrevBtn = document.getElementById("proj-prev-btn");
  const projNextBtn = document.getElementById("proj-next-btn");
  const projAllBtn = document.getElementById("proj-all-btn");
  const projectCounter = document.getElementById("project-counter");
  const thumbs = Array.from(document.querySelectorAll(".project-thumb"));

  // Custom cursor
  const cursorDot = document.querySelector(".cursor-dot");
  const cursorOutline = document.querySelector(".cursor-outline");

  // --- State ---
  let highestZ = 30;
  let soundEnabled = true;
  let audioCtx = null;
  let currentProjectIndex = "all";
  let currentLightboxIndex = 0;
  let lastFocusedBeforeLightbox = null;
  let dragState = null;

  const wrapIndex = (idx, total) => ((idx % total) + total) % total;

  // --- Sound Effects (Web Audio API) ---
  function playTone(freq = 520, duration = 0.06, type = "sine") {
    if (!soundEnabled || duration <= 0) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {
      // Ignore audio errors on restricted devices
    }
  }

  // --- Clock ---
  function updateClock() {
    if (!trayClock) return;
    trayClock.textContent = new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit"
    });
  }
  updateClock();
  setInterval(updateClock, 15000);

  // --- Theme & Sound ---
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
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (savedTheme === "dark" || (!savedTheme && prefersDark)) {
      setTheme(true);
    }
  } catch (_) {}

  themeToggle?.addEventListener("click", () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    setTheme(!isDark);
    playTone(640, 0.07, "triangle");
  });

  soundToggle?.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggle.textContent = soundEnabled ? "🔊 Sound" : "🔇 Muted";
    if (soundEnabled) playTone(700, 0.07, "sine");
  });

  // --- Window & Taskbar Management ---
  function getTopmostVisibleWindow() {
    let topWin = null;
    let maxZ = -1;
    for (const win of windows) {
      if (win.classList.contains("hidden")) continue;
      const z = parseInt(window.getComputedStyle(win).zIndex, 10) || 0;
      if (z >= maxZ) {
        maxZ = z;
        topWin = win;
      }
    }
    return topWin;
  }

  function syncTaskbar() {
    const activeWin = getTopmostVisibleWindow();
    for (const tab of taskTabs) {
      const winId = tab.getAttribute("data-task");
      const winEl = document.getElementById(winId);
      const isVisible = Boolean(winEl && !winEl.classList.contains("hidden"));
      tab.classList.toggle("hidden", !isVisible);
      tab.classList.toggle("active", Boolean(activeWin && activeWin.id === winId));
    }
  }

  function focusWindow(winEl) {
    if (!winEl) return;
    highestZ += 1;
    winEl.style.zIndex = String(highestZ);
    syncTaskbar();
  }

  function getClampedPosition(left, top, width, height) {
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
    const maxTop = Math.max(
      VIEWPORT_MARGIN,
      window.innerHeight - TASKBAR_HEIGHT - VIEWPORT_MARGIN - height
    );
    return {
      left: Math.min(Math.max(VIEWPORT_MARGIN, left), maxLeft),
      top: Math.min(Math.max(VIEWPORT_MARGIN, top), maxTop)
    };
  }

  function clampWindowToViewport(winEl) {
    if (!winEl || winEl.classList.contains("hidden") || winEl.classList.contains("maximized") || isMobileViewport()) {
      return;
    }
    const rect = winEl.getBoundingClientRect();
    const currentLeft = parseFloat(winEl.style.left);
    const currentTop = parseFloat(winEl.style.top);
    const clamped = getClampedPosition(
      Number.isNaN(currentLeft) ? rect.left : currentLeft,
      Number.isNaN(currentTop) ? rect.top : currentTop,
      rect.width,
      rect.height
    );
    if (!Number.isNaN(currentLeft)) winEl.style.left = `${clamped.left}px`;
    if (!Number.isNaN(currentTop)) winEl.style.top = `${clamped.top}px`;
  }

  function closeStartMenu() {
    startMenu?.classList.add("hidden");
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
    const isNowMaximized = winEl.classList.toggle("maximized");
    if (!isNowMaximized) {
      clampWindowToViewport(winEl);
    }
    focusWindow(winEl);
    playTone(620, 0.06, "triangle");
  }

  startBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    startMenu?.classList.toggle("hidden");
    playTone(500, 0.05, "sine");
  });

  for (const win of windows) {
    win.addEventListener("pointerdown", () => focusWindow(win));
  }

  document.addEventListener("click", (e) => {
    const openTrigger = e.target.closest("[data-open]");
    if (openTrigger) {
      openWindow(openTrigger.getAttribute("data-open"));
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

    if (
      startMenu &&
      !startMenu.classList.contains("hidden") &&
      !e.target.closest("#start-btn") &&
      !e.target.closest("#start-menu")
    ) {
      closeStartMenu();
    }
  });

  // --- Pointer Dragging ---
  document.addEventListener("pointerdown", (e) => {
    if (isMobileViewport() || (e.button !== undefined && e.button !== 0)) return;
    if (e.target.closest(".win-btn")) return;

    const titlebar = e.target.closest(".window-titlebar[data-drag-target]");
    if (!titlebar) return;

    const winEl = document.getElementById(titlebar.getAttribute("data-drag-target"));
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
    const pos = getClampedPosition(
      dragState.origLeft + (e.clientX - dragState.startX),
      dragState.origTop + (e.clientY - dragState.startY),
      dragState.width,
      dragState.height
    );
    dragState.winEl.style.left = `${pos.left}px`;
    dragState.winEl.style.top = `${pos.top}px`;
  });

  const endDrag = () => {
    dragState = null;
  };
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);

  window.addEventListener("resize", () => {
    for (const win of windows) {
      clampWindowToViewport(win);
    }
  });

  // --- Project Switcher ---
  function renderProjectView(selection) {
    const total = projectCards.length;
    const isAll = selection === "all";
    const validIdx = isAll
      ? null
      : wrapIndex(Number.isNaN(Number(selection)) ? 0 : Number(selection), total);

    currentProjectIndex = isAll ? "all" : validIdx;

    for (const tab of projectTabs) {
      tab.classList.toggle(
        "active",
        tab.getAttribute("data-project-index") === String(currentProjectIndex)
      );
    }

    for (const card of projectCards) {
      const itemIdx = Number(card.getAttribute("data-project-item"));
      card.style.display = isAll || itemIdx === validIdx ? "" : "none";
    }

    projectGrid?.classList.toggle("single-view", !isAll);
    if (singleNav) singleNav.hidden = isAll;
    if (!isAll && projectCounter) {
      projectCounter.textContent = `${validIdx + 1} / ${total}`;
    }
  }

  for (const tab of projectTabs) {
    tab.addEventListener("click", () => {
      const val = tab.getAttribute("data-project-index");
      renderProjectView(val === "all" ? "all" : Number(val));
      playTone(540, 0.05, "sine");
    });
  }

  projPrevBtn?.addEventListener("click", () => {
    const base = currentProjectIndex === "all" ? 0 : currentProjectIndex;
    renderProjectView(base - 1);
    playTone(480, 0.05, "sine");
  });

  projNextBtn?.addEventListener("click", () => {
    const base = currentProjectIndex === "all" ? 0 : currentProjectIndex;
    renderProjectView(base + 1);
    playTone(560, 0.05, "sine");
  });

  projAllBtn?.addEventListener("click", () => {
    renderProjectView("all");
    playTone(520, 0.05, "sine");
  });

  // --- Lightbox ---
  function showLightboxArtwork(index) {
    if (!thumbs.length || !lightbox || !lightboxImg) return;
    currentLightboxIndex = wrapIndex(index, thumbs.length);
    const thumb = thumbs[currentLightboxIndex];
    const fullSrc = thumb.getAttribute("data-full-src") || thumb.getAttribute("src") || "";
    const title = thumb.getAttribute("data-title") || thumb.getAttribute("alt") || "Artwork Preview";

    lightboxImg.src = fullSrc;
    lightboxImg.alt = title;
    if (lightboxTitle) {
      lightboxTitle.textContent = `${title} (${currentLightboxIndex + 1} / ${thumbs.length})`;
    }
  }

  function openLightbox(index) {
    if (!lightbox) return;
    lastFocusedBeforeLightbox = document.activeElement;
    showLightboxArtwork(index);
    lightbox.classList.remove("hidden");
    document.body.classList.add("modal-open");
    lightboxClose?.focus();
    playTone(650, 0.06, "triangle");
  }

  function closeLightbox() {
    if (!lightbox || lightbox.classList.contains("hidden")) return;
    lightbox.classList.add("hidden");
    document.body.classList.remove("modal-open");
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

  lightboxPrev?.addEventListener("click", () => {
    showLightboxArtwork(currentLightboxIndex - 1);
    playTone(500, 0.05, "sine");
  });

  lightboxNext?.addEventListener("click", () => {
    showLightboxArtwork(currentLightboxIndex + 1);
    playTone(580, 0.05, "sine");
  });

  lightboxClose?.addEventListener("click", closeLightbox);

  lightbox?.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });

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
    const hoverTargets = "a, button, .project-thumb, .window-titlebar";

    document.addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      cursorDot.style.left = `${mouseX}px`;
      cursorDot.style.top = `${mouseY}px`;
    });

    document.addEventListener("pointerover", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (e.target.closest(hoverTargets)) cursorOutline.classList.add("hover");
    });

    document.addEventListener("pointerout", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (e.target.closest(hoverTargets)) cursorOutline.classList.remove("hover");
    });

    const animateOutline = () => {
      outlineX += (mouseX - outlineX) * 0.22;
      outlineY += (mouseY - outlineY) * 0.22;
      cursorOutline.style.left = `${outlineX}px`;
      cursorOutline.style.top = `${outlineY}px`;
      requestAnimationFrame(animateOutline);
    };
    requestAnimationFrame(animateOutline);
  }
})();
