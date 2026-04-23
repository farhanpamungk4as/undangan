    const shell = document.querySelector(".shell");
    const appMain = document.getElementById("appMain");
    const coverScreen = document.getElementById("coverScreen");
    const openInvitation = document.getElementById("openInvitation");
    const petalRain = document.getElementById("petalRain");
    const panelDots = document.querySelector(".panel-dots");
    const panels = Array.from(document.querySelectorAll("[data-panel]"));
    if (panelDots) {
      if (panels.length > 1) {
        panelDots.innerHTML = panels.map((_, index) => `<div class="panel-dot${index === 0 ? " is-active" : ""}"></div>`).join("");
      } else {
        panelDots.hidden = true;
      }
    }
    const dots = Array.from(document.querySelectorAll(".panel-dot"));
    const params = new URLSearchParams(window.location.search);
    const rawGuest = (params.get("to") || params.get("guest") || params.get("nama") || "").trim();
    const guestName = rawGuest || "Bapak/Ibu/Saudara/i";
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const OPEN_TRANSITION_MS = 980;
    const PANEL_TRANSITION_MS = 820;
    const scrollDynamicItems = Array.from(document.querySelectorAll(".scroll-dynamic"));
    const bloomMotionItems = Array.from(document.querySelectorAll("[data-bloom-motion]"));
    const countdownItems = Array.from(document.querySelectorAll("[data-countdown-target]"));
    const countdownDateFormatter = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta"
    });
    let isOpening = false;
    let scrollDynamicFrame = 0;
    let activePanel = null;
    let panelTransitionTimer = 0;
    const coverGuestName = document.getElementById("coverGuestName");
    if (coverGuestName) {
      coverGuestName.textContent = guestName;
    }
    document.title = `Undangan Farhan & Chika${rawGuest ? ` - ${guestName}` : ""}`;

    function updateBackdrops(activePanel) {
      shell.classList.toggle("has-intro-backdrop", Boolean(activePanel && activePanel.classList.contains("panel--intro")));
      shell.classList.toggle("has-focus-backdrop", Boolean(activePanel && activePanel.classList.contains("panel--focus")));
    }

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    function padCountdownValue(value) {
      return String(value).padStart(2, "0");
    }

    function formatCountdownDate(targetTime) {
      const label = countdownDateFormatter.format(new Date(targetTime));
      return label.charAt(0).toUpperCase() + label.slice(1);
    }

    function updateCountdowns() {
      if (!countdownItems.length) {
        return;
      }

      const now = Date.now();

      countdownItems.forEach((item) => {
        const targetTime = Date.parse(item.dataset.countdownTarget || "");
        if (Number.isNaN(targetTime)) {
          return;
        }

        const distance = Math.max(0, targetTime - now);
        const totalSeconds = Math.floor(distance / 1000);
        const days = Math.floor(totalSeconds / 86400);
        const hours = Math.floor((totalSeconds % 86400) / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        const parts = {
          days: padCountdownValue(days),
          hours: padCountdownValue(hours),
          minutes: padCountdownValue(minutes),
          seconds: padCountdownValue(seconds)
        };

        Object.entries(parts).forEach(([part, value]) => {
          const partNode = item.querySelector(`[data-countdown-part="${part}"]`);
          if (partNode) {
            partNode.textContent = value;
          }
        });

        const statusNode = item.querySelector("[data-countdown-status]");
        if (statusNode) {
          statusNode.textContent = distance > 0
            ? `Menuju ${formatCountdownDate(targetTime)}`
            : "Hari bahagia kami telah tiba.";
        }
      });
    }

    function updateScrollDynamics() {
      scrollDynamicFrame = 0;

      if (!appMain) {
        return;
      }

      syncActivePanelFromViewport();

      if (motionQuery.matches || !scrollDynamicItems.length) {
        return;
      }

      const rootRect = appMain.getBoundingClientRect();
      const viewHeight = rootRect.height || window.innerHeight;
      const viewCenter = viewHeight / 2;

      scrollDynamicItems.forEach((item) => {
        const rect = item.getBoundingClientRect();
        const center = rect.top - rootRect.top + (rect.height / 2);
        const rawProgress = (center - viewCenter) / viewHeight;
        const progress = clamp(rawProgress, -1, 1);
        const eased = Math.sign(progress) * Math.pow(Math.abs(progress), 0.9);
        const shiftX = eased * Number(item.dataset.scrollX || 0);
        const shiftY = eased * Number(item.dataset.scrollY || 0);
        const rotate = eased * Number(item.dataset.scrollRotate || 0);
        const scaleRange = Number(item.dataset.scrollScale || 0);
        const scale = 1 + ((1 - Math.abs(progress)) * scaleRange);

        item.style.setProperty("--scroll-shift-x", `${shiftX.toFixed(2)}px`);
        item.style.setProperty("--scroll-shift-y", `${shiftY.toFixed(2)}px`);
        item.style.setProperty("--scroll-rotate", `${rotate.toFixed(2)}deg`);
        item.style.setProperty("--scroll-scale", scale.toFixed(4));
      });

      bloomMotionItems.forEach((item) => {
        const rect = item.getBoundingClientRect();
        const center = rect.top - rootRect.top + (rect.height / 2);
        const rawProgress = (center - viewCenter) / viewHeight;
        const progress = clamp(rawProgress, -1, 1);
        const eased = Math.sign(progress) * Math.pow(Math.abs(progress), 0.68);
        const intensity = 1.35;
        const shiftX = eased * Number(item.dataset.bloomX || 0) * intensity;
        const shiftY = eased * Number(item.dataset.bloomY || 0) * intensity;
        const rotate = eased * Number(item.dataset.bloomRotate || 0) * intensity;
        const scaleRange = Number(item.dataset.bloomScale || 0);
        const scale = 1 + ((1 - Math.abs(progress)) * scaleRange * 1.25);

        item.style.setProperty("--bloom-shift-x", `${shiftX.toFixed(2)}px`);
        item.style.setProperty("--bloom-shift-y", `${shiftY.toFixed(2)}px`);
        item.style.setProperty("--bloom-rotate", `${rotate.toFixed(2)}deg`);
        item.style.setProperty("--bloom-scale", scale.toFixed(4));
      });
    }

    function requestScrollDynamics() {
      if (scrollDynamicFrame) {
        return;
      }

      scrollDynamicFrame = window.requestAnimationFrame(updateScrollDynamics);
    }

    function getViewportCenterPanel() {
      if (!appMain || !panels.length) {
        return null;
      }

      const rootRect = appMain.getBoundingClientRect();
      const viewportCenter = rootRect.top + ((rootRect.height || window.innerHeight) / 2);
      let containingPanel = null;
      let nearestPanel = panels[0];
      let nearestDistance = Number.POSITIVE_INFINITY;

      panels.forEach((panel) => {
        const rect = panel.getBoundingClientRect();
        if (rect.top <= viewportCenter && rect.bottom >= viewportCenter) {
          containingPanel = panel;
        }

        const panelCenter = rect.top + (rect.height / 2);
        const distance = Math.abs(panelCenter - viewportCenter);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestPanel = panel;
        }
      });

      return containingPanel || nearestPanel;
    }

    function syncActivePanelFromViewport() {
      const nextPanel = getViewportCenterPanel();
      if (nextPanel) {
        setActivePanel(nextPanel);
      }
    }

    function clearPanelTransitions() {
      panels.forEach((panel) => {
        panel.classList.remove(
          "panel-transition-entering",
          "panel-transition-leaving",
          "panel-transition-entering--forward",
          "panel-transition-entering--backward",
          "panel-transition-leaving--forward",
          "panel-transition-leaving--backward"
        );
      });

      shell.classList.remove("is-panel-switching", "is-panel-forward", "is-panel-backward");
    }

    function startPanelTransition(previousPanel, nextPanel) {
      if (!previousPanel || !nextPanel || previousPanel === nextPanel || motionQuery.matches) {
        return;
      }

      const previousIndex = panels.indexOf(previousPanel);
      const nextIndex = panels.indexOf(nextPanel);
      if (previousIndex === -1 || nextIndex === -1) {
        return;
      }

      const direction = nextIndex > previousIndex ? "forward" : "backward";

      window.clearTimeout(panelTransitionTimer);
      clearPanelTransitions();

      previousPanel.classList.add("panel-transition-leaving", `panel-transition-leaving--${direction}`);
      nextPanel.classList.add("panel-transition-entering", `panel-transition-entering--${direction}`);
      shell.classList.add("is-panel-switching", `is-panel-${direction}`);

      panelTransitionTimer = window.setTimeout(clearPanelTransitions, PANEL_TRANSITION_MS);
    }

    function setActivePanel(nextPanel) {
      if (!nextPanel) {
        updateBackdrops(null);
        return;
      }

      if (nextPanel === activePanel) {
        updateBackdrops(nextPanel);
        return;
      }

      const previousPanel = activePanel;
      startPanelTransition(previousPanel, nextPanel);

      panels.forEach((panel, index) => {
        const isActive = panel === nextPanel;
        panel.classList.toggle("is-active", isActive);
        if (dots[index]) {
          dots[index].classList.toggle("is-active", isActive);
        }
      });
      activePanel = nextPanel;
      updateBackdrops(nextPanel);
      requestScrollDynamics();
    }

    if (panels[0]) {
      setActivePanel(panels[0]);
    } else {
      updateBackdrops(null);
    }

    function createPetals() {
      if (!petalRain || motionQuery.matches) {
        return;
      }

      const petalCount = 11;

      for (let index = 0; index < petalCount; index += 1) {
        const petal = document.createElement("span");
        petal.className = "petal";

        const size = 7 + Math.random() * 6;
        const left = Math.random() * 100;
        const drift = -10 + Math.random() * 20;
        const duration = 8.2 + Math.random() * 5.2;
        const delay = Math.random() * -12;
        const spin = 160 + Math.random() * 260;
        const opacity = 0.32 + Math.random() * 0.22;
        const blur = Math.random() > 0.78 ? Math.random() * 0.35 : 0;
        const scale = 0.72 + Math.random() * 0.22;
        const tilt = 12 + Math.random() * 22;
        const roll = -26 + Math.random() * 52;
        const startRotation = -90 + Math.random() * 180;
        const radii = [
          "62% 38% 60% 40% / 42% 58% 42% 58%",
          "58% 42% 66% 34% / 38% 62% 40% 60%",
          "64% 36% 52% 48% / 46% 54% 44% 56%",
          "56% 44% 63% 37% / 35% 65% 45% 55%"
        ];

        petal.style.setProperty("--size", `${size.toFixed(2)}px`);
        petal.style.setProperty("--left", `${left.toFixed(2)}%`);
        petal.style.setProperty("--drift", `${drift.toFixed(2)}vw`);
        petal.style.setProperty("--duration", `${duration.toFixed(2)}s`);
        petal.style.setProperty("--delay", `${delay.toFixed(2)}s`);
        petal.style.setProperty("--spin", `${spin.toFixed(0)}deg`);
        petal.style.setProperty("--opacity", opacity.toFixed(2));
        petal.style.setProperty("--blur", `${blur.toFixed(2)}px`);
        petal.style.setProperty("--scale", scale.toFixed(2));
        petal.style.setProperty("--tilt", tilt.toFixed(2));
        petal.style.setProperty("--roll", roll.toFixed(2));
        petal.style.setProperty("--rz-start", `${startRotation.toFixed(0)}deg`);
        petal.style.setProperty("--petal-radius", radii[index % radii.length]);

        petalRain.appendChild(petal);
      }
    }

    createPetals();

    if (countdownItems.length) {
      updateCountdowns();
      window.setInterval(updateCountdowns, 1000);
    }

    function finishOpening() {
      shell.classList.remove("is-opening");
      shell.classList.add("is-opened");
      coverScreen.classList.remove("is-opening");
      coverScreen.classList.add("is-hidden");
      coverScreen.setAttribute("aria-hidden", "true");
      appMain.scrollTop = 0;
      isOpening = false;
      requestScrollDynamics();
    }

    function openCard() {
      if (isOpening || coverScreen.classList.contains("is-hidden")) {
        return;
      }

      isOpening = true;
      openInvitation.disabled = true;

      if (motionQuery.matches) {
        finishOpening();
        return;
      }

      shell.classList.add("is-opening");
      coverScreen.classList.add("is-opening");
      window.setTimeout(finishOpening, OPEN_TRANSITION_MS);
    }

    openInvitation.addEventListener("click", openCard);
    openInvitation.addEventListener("touchend", (event) => {
      event.preventDefault();
      openCard();
    }, { passive: false });

    if (appMain && (panels.length > 1 || scrollDynamicItems.length || bloomMotionItems.length)) {
      appMain.addEventListener("scroll", requestScrollDynamics, { passive: true });
      window.addEventListener("resize", requestScrollDynamics);

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(requestScrollDynamics);
      }

      requestScrollDynamics();
    }
