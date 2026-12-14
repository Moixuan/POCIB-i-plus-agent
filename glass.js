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

  const glassStylesheet = [...document.querySelectorAll('link[rel="stylesheet"]')]
    .find((link) => link.href.endsWith("/glass.css"));
  if (glassStylesheet) {
    const favicon = document.createElement("link");
    favicon.rel = "icon";
    favicon.type = "image/svg+xml";
    favicon.href = new URL("favicon.svg", glassStylesheet.href).href;
    document.head.append(favicon);
  }

  const header = document.querySelector("header");
  if (!header) return;

  const chatTitle = document.querySelector("#title");
  if (chatTitle) {
    const avatar = document.createElement("span");
    avatar.className = "merchant-avatar";
    avatar.setAttribute("role", "img");
    avatar.setAttribute("aria-label", "默认商户头像");

    const merchantName = document.createElement("span");
    merchantName.className = "merchant-name";

    const phaseName = document.createElement("span");
    phaseName.className = "chat-phase";

    const renderChatTitle = (value) => {
      const parts = value.split("·").map((part) => part.trim()).filter(Boolean);
      const nation = document.querySelector("#nation")?.value ?? "中国";
      const role = document.querySelector("#role")?.value === "买方" ? "卖方" : "买方";
      merchantName.textContent = `${nation}${role}商户`;
      phaseName.textContent = value === "尚未开始" ? "" : (parts.at(-1) ?? "");
      observer.disconnect();
      chatTitle.replaceChildren(avatar, merchantName, phaseName);
      observer.observe(chatTitle, { childList: true, characterData: true, subtree: true });
    };

    const observer = new MutationObserver(() => {
      renderChatTitle(chatTitle.textContent.trim());
    });
    observer.observe(chatTitle, { childList: true, characterData: true, subtree: true });
    renderChatTitle(chatTitle.textContent.trim());

    for (const id of ["nation", "role"]) {
      document.getElementById(id)?.addEventListener("change", () => {
        renderChatTitle(phaseName.textContent);
      });
    }
  }

  const pageTitle = document.createElement("span");
  pageTitle.className = "site-title";
  pageTitle.textContent = document.title
    .replace(/^实验[一二三] · /, "POCIB i+ · ")
    .replace("POCIB i+ 谈判模拟器", "POCIB i+ · 国际商务谈判");
  pageTitle.setAttribute("aria-label", pageTitle.textContent);
  header.append(pageTitle);

  const negotiation = document.querySelector("#negotiation");
  if (negotiation) {
    const standalone = new URLSearchParams(window.location.search).get("chat") === "standalone";
    if (standalone) {
      document.body.classList.add("standalone-chat");
      pageTitle.textContent = "POCIB i+ · 独立谈判";
      pageTitle.setAttribute("aria-label", pageTitle.textContent);
    }

    const choice = document.createElement("section");
    choice.className = "workspace-choice";
    choice.setAttribute("aria-label", "聊天页面选择");
    const copy = document.createElement("div");
    copy.className = "workspace-choice-copy";
    const heading = document.createElement("strong");
    heading.textContent = standalone ? "独立聊天页面" : "选择谈判方式";
    const description = document.createElement("p");
    description.textContent = standalone
      ? "本窗口独立运行；实验首页仍保留在原页面。"
      : "留在本页继续，或在新页面专注谈判；两边互不影响。";
    copy.append(heading, description);

    const actions = document.createElement("div");
    actions.className = "workspace-choice-actions";
    const stayLink = document.createElement("a");
    stayLink.className = "button secondary";
    stayLink.href = standalone ? "./" : "#negotiation";
    stayLink.textContent = standalone ? "返回实验首页" : "留在本页继续";
    actions.append(stayLink);

    const openLink = document.createElement("a");
    openLink.className = "button";
    openLink.href = standalone ? "?chat=standalone" : "?chat=standalone";
    openLink.textContent = standalone ? "再开一个聊天页 ↗" : "另开聊天页面 ↗";
    openLink.setAttribute("aria-label", openLink.textContent);
    openLink.addEventListener("click", (event) => {
      event.preventDefault();
      const config = Object.fromEntries(
        ["role", "nation", "product", "qty", "terms"].map((id) => [
          id,
          document.getElementById(id)?.value ?? ""
        ])
      );
      sessionStorage.setItem("pocib-chat-config", JSON.stringify(config));
      const newPage = window.open(openLink.href, "_blank");
      sessionStorage.removeItem("pocib-chat-config");
      if (!newPage) description.textContent = "浏览器拦截了新窗口，请允许弹出窗口后重试。";
    });
    actions.append(openLink);
    choice.append(copy, actions);
    negotiation.before(choice);

    if (standalone) {
      const storedConfig = sessionStorage.getItem("pocib-chat-config");
      sessionStorage.removeItem("pocib-chat-config");
      window.opener = null;
      if (storedConfig) {
        const config = JSON.parse(storedConfig);
        for (const id of ["role", "nation", "product", "qty", "terms"]) {
          const field = document.getElementById(id);
          if (field && typeof config[id] === "string") field.value = config[id];
        }
        document.getElementById("start")?.click();
      }
    }
  }

  const chatInput = document.querySelector("#input");
  const chatCard = document.querySelector("#negotiation > section > .card:has(.msgs)");
  const mobileChat = window.matchMedia("(max-width: 680px)");
  if (chatInput && chatCard) {
    let scrollBeforeKeyboard = 0;
    let pointerStarted = false;
    let focusTimer = 0;

    const dismissKeyboard = document.createElement("button");
    dismissKeyboard.className = "chat-keyboard-dismiss";
    dismissKeyboard.type = "button";
    dismissKeyboard.textContent = "完成";
    dismissKeyboard.setAttribute("aria-label", "收起键盘并返回页面内容");
    dismissKeyboard.addEventListener("click", () => chatInput.blur());
    chatCard.append(dismissKeyboard);

    const updateVisualViewport = () => {
      const viewport = window.visualViewport;
      const height = viewport?.height ?? window.innerHeight;
      const offsetTop = viewport?.offsetTop ?? 0;
      const bottomGap = Math.max(0, window.innerHeight - offsetTop - height);
      document.documentElement.style.setProperty("--chat-visual-height", `${height}px`);
      document.documentElement.style.setProperty("--chat-visual-bottom-gap", `${bottomGap}px`);
    };

    const restoreScroll = () => {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: scrollBeforeKeyboard, behavior: "instant" });
      });
    };

    chatInput.addEventListener("pointerdown", () => {
      if (mobileChat.matches) {
        scrollBeforeKeyboard = window.scrollY;
        pointerStarted = true;
      }
    }, { passive: true });

    chatInput.addEventListener("focus", () => {
      if (!mobileChat.matches) return;
      if (!pointerStarted) scrollBeforeKeyboard = window.scrollY;
      pointerStarted = false;
      window.clearTimeout(focusTimer);
      focusTimer = window.setTimeout(() => {
        pointerStarted = false;
      }, 0);

      document.body.classList.add("chat-keyboard-open");
      updateVisualViewport();
      window.visualViewport?.addEventListener("resize", updateVisualViewport);
      window.visualViewport?.addEventListener("scroll", updateVisualViewport);
      restoreScroll();
    });

    chatInput.addEventListener("blur", () => {
      if (!document.body.classList.contains("chat-keyboard-open")) return;
      document.body.classList.remove("chat-keyboard-open");
      window.visualViewport?.removeEventListener("resize", updateVisualViewport);
      window.visualViewport?.removeEventListener("scroll", updateVisualViewport);
      document.documentElement.style.removeProperty("--chat-visual-height");
      document.documentElement.style.removeProperty("--chat-visual-bottom-gap");
      restoreScroll();
    });
  }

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
