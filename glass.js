(() => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("width", "1");
  svg.setAttribute("height", "1");
  svg.style.cssText = "position:fixed;left:0;top:0;opacity:0;pointer-events:none;z-index:-1";
  svg.innerHTML = `
    <filter id="pocib-liquid-refraction" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="8" result="ripple"/>
      <feDisplacementMap in="SourceGraphic" in2="ripple" scale="5" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
  document.body.prepend(svg);

  const header = document.querySelector("header");
  if (!header) return;

  const pageTitle = document.createElement("span");
  pageTitle.className = "site-title";
  pageTitle.textContent = document.title
    .replace(/^实验[一二三] · /, "POCIB i+ · ")
    .replace("POCIB i+ 谈判模拟器", "POCIB i+ · 国际商务谈判");
  pageTitle.setAttribute("aria-label", pageTitle.textContent);
  header.append(pageTitle);

  const surfaces = new Set();
  const surfaceSelector = ".card, .module, .notice, .msg, .doc, .result";
  const registerSurfaces = (root) => {
    if (root instanceof Element && root.matches(surfaceSelector)) {
      surfaces.add(root);
      root.classList.add("glass-surface");
    }
    if (root.querySelectorAll) {
      root.querySelectorAll(surfaceSelector).forEach((surface) => {
        surfaces.add(surface);
        surface.classList.add("glass-surface");
      });
    }
  };
  registerSurfaces(document);

  new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach(registerSurfaces);
    });
  }).observe(document.body, { childList: true, subtree: true });

  let pointerFrame = 0;
  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      for (const surface of surfaces) {
        if (!surface.isConnected) {
          surfaces.delete(surface);
          continue;
        }
        const rect = surface.getBoundingClientRect();
        const dx = Math.max(rect.left - event.clientX, 0, event.clientX - rect.right);
        const dy = Math.max(rect.top - event.clientY, 0, event.clientY - rect.bottom);
        if (Math.hypot(dx, dy) > 115) {
          surface.removeAttribute("data-glass-edge");
          continue;
        }

        const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
        const right = x >= 0.5;
        const bottom = y >= 0.5;
        surface.dataset.glassEdge = `${bottom ? "b" : "t"}${right ? "r" : "l"}`;
        surface.style.setProperty("--glass-x", `${x * 100}%`);
        surface.style.setProperty("--glass-y", `${y * 100}%`);
        surface.style.setProperty("--near-x", right ? "100%" : "0%");
        surface.style.setProperty("--near-y", bottom ? "100%" : "0%");
        surface.style.setProperty("--far-x", right ? "0%" : "100%");
        surface.style.setProperty("--far-y", bottom ? "0%" : "100%");
      }
    });
  }, { passive: true });

  let lastScrollY = window.scrollY;
  let scrollFrame = 0;
  window.addEventListener("scroll", () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const currentY = window.scrollY;
      const delta = currentY - lastScrollY;
      if (currentY < 48 || delta < -5) {
        header.classList.remove("is-hidden");
      } else if (delta > 5) {
        header.classList.add("is-hidden");
      }
      lastScrollY = currentY;
    });
  }, { passive: true });
})();
