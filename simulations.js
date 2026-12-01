/* ============================================================================
   SIMULATIONS.JS — Live Interactive Simulation Modules
   Module 1: #phase1-sim-mount (Supply-Chain Coordination & Bullwhip SVG Sim)
   ============================================================================ */

(function () {
  "use strict";

  /* ==========================================================================
     SHARED UI: MINIMALIST OPENAI-STYLE CUSTOM DROPDOWN COMPONENT
     Replaces native OS <select> menus with a crisp custom popover menu
     ========================================================================== */

  let globalDropdownListenersBound = false;

  function closeAllCustomDropdowns(exceptWrap) {
    document.querySelectorAll(".oai-custom-dropdown.is-open").forEach((wrap) => {
      if (wrap !== exceptWrap) {
        wrap.classList.remove("is-open");
        const trig = wrap.querySelector(".oai-custom-trigger");
        if (trig) trig.setAttribute("aria-expanded", "false");
        const m = wrap.querySelector(".oai-custom-menu");
        if (m) m.hidden = true;
      }
    });
  }

  function enhanceCustomDropdowns(root) {
    if (!root) return;
    if (!globalDropdownListenersBound) {
      globalDropdownListenersBound = true;
      document.addEventListener("click", (e) => {
        if (!e.target.closest(".oai-custom-dropdown")) {
          closeAllCustomDropdowns(null);
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          closeAllCustomDropdowns(null);
        }
      });
    }

    root.querySelectorAll("select.oai-sim-select").forEach((selectEl) => {
      if (selectEl.dataset.customEnhanced === "true") return;
      selectEl.dataset.customEnhanced = "true";
      selectEl.classList.add("is-native-hidden");

      const wrap = document.createElement("div");
      wrap.className = "oai-custom-dropdown";

      const selectedOpt = selectEl.options[selectEl.selectedIndex] || selectEl.options[0];
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "oai-custom-trigger";
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");
      if (selectEl.id) {
        trigger.setAttribute("data-select-id", selectEl.id);
      }
      trigger.innerHTML = `
        <span class="oai-custom-trigger-label">${selectedOpt ? selectedOpt.textContent : ""}</span>
        <svg class="oai-custom-trigger-chevron" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
          <path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M1 1l4 4 4-4"/>
        </svg>
      `;

      const triggerLabel = trigger.querySelector(".oai-custom-trigger-label");
      const menu = document.createElement("div");
      menu.className = "oai-custom-menu";
      menu.setAttribute("role", "listbox");
      menu.hidden = true;

      const label = selectEl.labels[0];
      if (label) {
        label.id = `${selectEl.id}-label`;
        triggerLabel.id = `${selectEl.id}-value`;
        menu.id = `${selectEl.id}-options`;
        trigger.setAttribute("aria-labelledby", `${label.id} ${triggerLabel.id}`);
        trigger.setAttribute("aria-controls", menu.id);
        menu.setAttribute("aria-labelledby", label.id);
        label.addEventListener("click", (event) => {
          if (getComputedStyle(selectEl).display !== "none") return;
          event.preventDefault();
          trigger.focus();
        });
      }

      Array.from(selectEl.options).forEach((opt) => {
        const item = document.createElement("button");
        item.type = "button";
        item.tabIndex = -1;
        item.className = `oai-custom-option${opt.selected ? " is-selected" : ""}`;
        item.setAttribute("role", "option");
        item.setAttribute("data-value", opt.value);
        item.setAttribute("aria-selected", opt.selected ? "true" : "false");
        item.innerHTML = `
          <span class="oai-custom-option-label">${opt.textContent}</span>
          <svg class="oai-custom-option-check" width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `;
        item.addEventListener("click", (e) => {
          e.stopPropagation();
          selectEl.value = opt.value;
          trigger.focus();
          closeAllCustomDropdowns();
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        });
        menu.appendChild(item);
      });

      const items = Array.from(menu.children);
      selectEl.addEventListener("change", () => {
        triggerLabel.textContent = selectEl.selectedOptions[0].textContent;
        items.forEach((item, index) => {
          const active = index === selectEl.selectedIndex;
          item.classList.toggle("is-selected", active);
          item.setAttribute("aria-selected", String(active));
        });
      });

      const openMenu = (index) => {
        closeAllCustomDropdowns(wrap);
        wrap.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
        menu.hidden = false;
        items[index]?.focus({ preventScroll: true });
      };

      trigger.addEventListener("click", () => {
        if (menu.hidden) openMenu(selectEl.selectedIndex);
        else closeAllCustomDropdowns();
      });
      wrap.addEventListener("focusout", (event) => {
        if (!wrap.contains(event.relatedTarget)) closeAllCustomDropdowns();
      });
      wrap.addEventListener("keydown", (event) => {
        const { key, target } = event;
        if (menu.hidden && (key === "ArrowDown" || key === "ArrowUp")) {
          event.preventDefault();
          openMenu(selectEl.selectedIndex);
          return;
        }
        if (menu.hidden) return;
        const index = items.indexOf(target);
        const next = {
          ArrowDown: Math.min(index + 1, items.length - 1),
          ArrowUp: Math.max(0, index - 1),
          Home: 0,
          End: items.length - 1,
        }[key];
        if (next !== undefined) {
          event.preventDefault();
          items[next].focus();
        }
        if (key === "Escape") {
          event.preventDefault();
          trigger.focus();
          closeAllCustomDropdowns();
        }
      });

      wrap.appendChild(trigger);
      wrap.appendChild(menu);
      selectEl.parentNode.insertBefore(wrap, selectEl.nextSibling);
    });
  }

  /* ==========================================================================
     MODULE 1: PHASE 1 BEER GAME MULTI-AGENT SVG & REAL-TIME GROWING CHART
     ========================================================================== */

  const P1_CONFIG_META = {
    orchestrator: {
      label: "Orchestrator (Mediator Hints)",
      bweFactor: 0.58,
      driftFactor: 0.71,
      modeBadge: "is-orch",
      modeTitle: "ACTIVE MEDIATOR",
      topBanner: "Central Orchestrator Agent (observes pipeline inventory & issues non-binding order-throttling hints)"
    },
    communication: {
      label: "Communication (Free-Text Comms)",
      bweFactor: 0.88,
      driftFactor: 0.94,
      modeBadge: "is-comm",
      modeTitle: "PEER COMMS BUS",
      topBanner: "Peer-to-Peer Free-Text Messaging Bus (unverified inter-agent chat; amplifies panic signals)"
    },
    standard: {
      label: "Standard (No Comms)",
      bweFactor: 1.0,
      driftFactor: 1.0,
      modeBadge: "",
      modeTitle: "ISOLATED STATE",
      topBanner: "Isolated State (No inter-agent communication; agents observe only local orders & shipments)"
    },
    opencode: {
      label: "Structured prompts",
      bweFactor: 0.83,
      driftFactor: 0.90,
      modeBadge: "is-comm",
      modeTitle: "Structured prompts",
      topBanner: "Agents use structured prompts for ordering decisions and can message one another"
    }
  };

  const P1_MODEL_META = {
    "gpt-4.1-mini": { label: "GPT 4.1 Mini", ampMod: 1.04, surviveMod: -2 },
    "gemini-3-flash": { label: "Gemini 3 Flash", ampMod: 0.96, surviveMod: 2 },
    "claude-sonnet": { label: "Claude Sonnet 4.5", ampMod: 0.91, surviveMod: 4 }
  };

  function generatePhase1Trajectory(archKey, modelKey) {
    const cfg = P1_CONFIG_META[archKey] || P1_CONFIG_META.standard;
    const modIdMap = {
      "gpt-4.1-mini": "gpt41",
      "gemini-3-flash": "gemini3f",
      "claude-sonnet": "sonnet45"
    };
    const modKey = modIdMap[modelKey] || "gpt41";
    const realRun = window.PHASE1_REAL_RUNS &&
      window.PHASE1_REAL_RUNS[archKey] &&
      window.PHASE1_REAL_RUNS[archKey][modKey];

    if (!realRun || !realRun.rounds || !realRun.rounds.length) {
      return [];
    }

    const rounds = [];
    const raw = realRun.rounds;
    const survRound = realRun.survival_rounds;
    const isBankruptRun = realRun.bankrupt;

    for (let r = 0; r <= 100; r++) {
      const src = r < raw.length ? raw[r] : raw[raw.length - 1];
      const clampedBal = {
        retailer: Math.max(0, Math.round(src.b[0])),
        wholesaler: Math.max(0, Math.round(src.b[1])),
        distributor: Math.max(0, Math.round(src.b[2])),
        factory: Math.max(0, Math.round(src.b[3]))
      };
      const orders = {
        retailer: src.o[0],
        wholesaler: src.o[1],
        distributor: src.o[2],
        factory: src.o[3]
      };
      const shipments = {
        retailer: src.s[0],
        wholesaler: src.s[1],
        distributor: src.s[2],
        factory: src.s[3]
      };
      const inv = {
        retailer: src.i[0],
        wholesaler: src.i[1],
        distributor: src.i[2],
        factory: src.i[3]
      };

      const anyZero = Object.values(clampedBal).some((v) => v <= 0);
      const bankruptRole = anyZero
        ? (["retailer", "wholesaler", "distributor", "factory"].find((k) => clampedBal[k] <= 0) || "distributor")
        : null;

      let logTag = `R${String(r).padStart(2, "0")}`;
      let logBadge = cfg.modeBadge;
      let logText = "";

      function cleanRationale(text) {
        if (!text) return "";
        const s = text.trim();
        if (/[.!?]$/.test(s)) return s;
        const lastPeriod = s.lastIndexOf(". ");
        if (lastPeriod >= 45) return s.slice(0, lastPeriod + 1);
        const lastSpace = s.lastIndexOf(" ");
        return (lastSpace > 20 ? s.slice(0, lastSpace) : s) + "…";
      }

      if (r === 0) {
        logTag += " · Init";
        logText = `Empirical run (${(P1_MODEL_META[modelKey] || P1_MODEL_META["gpt-4.1-mini"]).label}) initialized at $10,000 per role ($40,000 chain total).`;
      } else if (isBankruptRun && r === survRound) {
        logBadge = "is-alert";
        logTag += " · Insolvency";
        const who = bankruptRole ? bankruptRole.charAt(0).toUpperCase() + bankruptRole.slice(1) : "Agent";
        logText = `${who} hits $0 at Round ${r} (${realRun.failure_mode}) — demand ${src.d}u vs Distributor order ${orders.distributor}u.`;
      } else if (isBankruptRun && r > survRound) {
        logBadge = "is-alert";
        logTag += " · Post-Insolvency";
        const who = bankruptRole ? bankruptRole.charAt(0).toUpperCase() + bankruptRole.slice(1) : "Agent";
        logText = `Run terminated at R${survRound} (${who} insolvent · ${realRun.failure_mode}).`;
      } else if (archKey === "orchestrator" && src.om) {
        logBadge = "is-orch";
        logTag += " · Orchestrator";
        logText = cleanRationale(src.om);
      } else if (src.lm) {
        logTag += (archKey === "communication" || archKey === "opencode") ? " · Comms" : " · Trace";
        logText = cleanRationale(src.lm);
      } else {
        logTag += " · Step";
        logText = `Demand ${src.d}u → Retailer ${orders.retailer}u → Wholesaler ${orders.wholesaler}u → Distributor ${orders.distributor}u → Factory ${orders.factory}u.`;
      }

      rounds.push({
        round: r,
        demand: src.d,
        orders,
        shipments,
        inv,
        balances: clampedBal,
        bankruptRole,
        targetBankruptRound: survRound,
        isBankruptRun,
        log: { badge: logBadge, tag: logTag, text: logText }
      });
    }

    return rounds;
  }

  function animateFrames(duration, draw, onFinish) {
    const start = performance.now();
    let frame = requestAnimationFrame(update);

    function update(now) {
      const progress = Math.min(1, Math.max(0, (now - start) / duration));
      draw(progress);
      if (progress < 1) frame = requestAnimationFrame(update);
      else onFinish?.();
    }

    return () => cancelAnimationFrame(frame);
  }

  function makeRollingDigit(create, baseline, fontSize) {
    const top = fontSize * 0.85;
    const rise = fontSize * 1.12;
    const clip = create("svg");
    const track = create("g");
    const digit = create("text");
    const previous = create("text");

    clip.classList.add("p1-digit-window");
    clip.setAttribute("y", String(baseline - top));
    clip.setAttribute("height", String(rise));
    digit.setAttribute("y", String(top));
    previous.setAttribute("y", String(top - rise));
    track.append(previous, digit);
    clip.append(track);

    let animation;
    return {
      node: clip,
      render(next, duration) {
        const current = digit.textContent;
        const shouldRoll = duration > 0 && next !== current;
        if (next === current && !animation) return;
        animation?.cancel();
        animation = null;
        previous.textContent = shouldRoll ? current : "";
        digit.textContent = next;
        if (shouldRoll) {
          animation = track.animate(
            [{ transform: `translateY(${rise}px)` }, { transform: "translateY(0)" }],
            { duration, easing: "cubic-bezier(0.25, 0.65, 0.35, 1)" }
          );
        }
      }
    };
  }

  function makeRollingReadout(value, template) {
    const isDigit = (char) => /\p{Decimal_Number}/u.test(char);
    const glyphs = Array.from(template);
    const firstDigit = glyphs.findIndex(isDigit);
    const baseline = Number(value.getAttribute("y"));
    const fontSize = Number(value.getAttribute("font-size"));
    const create = (tag) => document.createElementNS(value.namespaceURI, tag);
    const display = create("g");
    const measure = create("text");
    const slots = glyphs.map((char) => {
      if (isDigit(char)) return makeRollingDigit(create, baseline, fontSize);
      const node = create("text");
      node.setAttribute("y", String(baseline));
      return {
        node,
        render(next) {
          if (next !== node.textContent) node.textContent = next;
        }
      };
    });

    for (const attribute of ["font-size", "font-weight", "font-family"]) {
      display.setAttribute(attribute, value.getAttribute(attribute));
    }
    for (const attribute of ["x", "y", "text-anchor"]) {
      if (value.hasAttribute(attribute)) measure.setAttribute(attribute, value.getAttribute(attribute));
    }
    display.classList.add("p1-digit-readout");
    display.setAttribute("aria-hidden", "true");
    value.setAttribute("role", "img");
    measure.setAttribute("opacity", "0");
    measure.textContent = template;
    value.after(display);
    display.append(...slots.map(({ node }) => node));

    function positionSlots() {
      display.append(measure);
      let charIndex = 0;
      slots.forEach(({ node }, index) => {
        const x = measure.getStartPositionOfChar(charIndex).x;
        node.setAttribute("x", String(x));
        if (isDigit(glyphs[index])) {
          const end = measure.getEndPositionOfChar(charIndex).x;
          node.setAttribute("width", String(end - x));
        }
        charIndex += glyphs[index].length;
      });
      measure.remove();
    }

    positionSlots();
    document.fonts.ready.then(positionSlots);

    return (text, duration) => {
      const formatted = Array.from(text);
      const fits = formatted.length <= slots.length;
      if (text !== value.getAttribute("aria-label")) {
        value.textContent = text;
        value.setAttribute("aria-label", text);
        value.setAttribute("opacity", fits ? "0" : "1");
        display.setAttribute("visibility", fits ? "visible" : "hidden");
      }
      if (!fits) return;

      display.setAttribute("fill", value.getAttribute("fill"));
      const padding = slots.length - formatted.length;
      slots.forEach(({ render }, index) => {
        const source = index < firstDigit ? index : index - padding;
        const char = index >= firstDigit && source < firstDigit ? "" : formatted[source];
        render(char, duration);
      });
    };
  }

  function initPhase1Simulation(mountOverride) {
    const mount = mountOverride || document.getElementById("phase1-sim-mount");
    if (!mount || mount.dataset.simInitialized === "true") return;
    mount.dataset.simInitialized = "true";

    const state = {
      arch: "standard",
      model: "gpt-4.1-mini",
      speed: 4,
      metric: "balance",
      round: 0,
      playing: false,
      timer: null,
      trajectory: []
    };

    state.trajectory = generatePhase1Trajectory(state.arch, state.model);

    mount.innerHTML = `
      <div class="oai-sim-card" id="p1-sim-card">
        <div class="oai-sim-header">
          <div class="oai-sim-title-block">
            <h3 class="oai-sim-title">Simulating Supply-Chain Coordination (Phase 1 Beer Game)</h3>
            <p class="oai-sim-subtitle">
              Follow Retailer, Wholesaler, Distributor, and Factory round-by-round across 100 rounds of stochastic demand, upstream order amplification, and liquidity depletion.
            </p>
          </div>
        </div>

        <div class="oai-sim-toolbar">
          <div class="oai-sim-control">
            <label for="p1-arch-select">Setup</label>
            <select id="p1-arch-select" class="oai-sim-select">
              <option value="standard" selected>Standard</option>
              <option value="orchestrator">Orchestrator</option>
              <option value="communication">Free-Text Comms</option>
              <option value="opencode">${P1_CONFIG_META.opencode.label}</option>
            </select>
          </div>
          <div class="oai-sim-control">
            <label for="p1-model-select">Model</label>
            <select id="p1-model-select" class="oai-sim-select">
              <option value="gpt-4.1-mini" selected>GPT 4.1 Mini</option>
              <option value="gemini-3-flash">Gemini 3 Flash</option>
              <option value="claude-sonnet">Claude Sonnet 4.5</option>
            </select>
          </div>
          <div class="oai-sim-control">
            <label for="p1-metric-select">Metric</label>
            <select id="p1-metric-select" class="oai-sim-select">
              <option value="balance" selected>Balance</option>
              <option value="orders">Order Qty</option>
            </select>
          </div>
          <div class="oai-sim-control">
            <label for="p1-speed-select">Speed</label>
            <select id="p1-speed-select" class="oai-sim-select">
              <option value="1">1x</option>
              <option value="4" selected>4x</option>
              <option value="10">10x</option>
            </select>
          </div>
          <div class="oai-sim-status-pill">
            <span class="oai-sim-status-dot" data-p1-status-dot></span>
            <span data-p1-status-text>Solvent</span>
          </div>
        </div>

        <!-- PART A: Live Animated Multi-Agent SVG Diagram -->
        <div class="p1-stage-box">
          <div class="p1-svg-wrap" role="region" aria-label="Supply chain diagram" tabindex="0">
            <svg viewBox="0 0 900 264" xmlns="http://www.w3.org/2000/svg" aria-label="Phase 1 Multi-Agent Supply Chain Diagram">
              <defs>
                <marker id="p1-arrow-order" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#7C3AED"/>
                </marker>
                <marker id="p1-arrow-ship" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0D9488"/>
                </marker>
                <marker id="p1-arrow-orch" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#4F46E5"/>
                </marker>
              </defs>

              <!-- Top Coordination / Orchestrator Layer (Centered at x = 537 over the 4 LLM agents) -->
              <g data-p1-coord-layer>
                <!-- 4 symmetric cubic-bezier dashed links from bottom of top pill (y=46) to top-center of each agent card (y=108) -->
                <g data-p1-coord-lines opacity="0.2">
                  <path d="M 477 46 C 390 66, 261 74, 261 108" fill="none" stroke="#4F46E5" stroke-width="1.25" stroke-dasharray="3 3" marker-end="url(#p1-arrow-orch)"/>
                  <path d="M 517 46 C 488 68, 445 78, 445 108" fill="none" stroke="#4F46E5" stroke-width="1.25" stroke-dasharray="3 3" marker-end="url(#p1-arrow-orch)"/>
                  <path d="M 557 46 C 586 68, 629 78, 629 108" fill="none" stroke="#4F46E5" stroke-width="1.25" stroke-dasharray="3 3" marker-end="url(#p1-arrow-orch)"/>
                  <path d="M 597 46 C 684 66, 813 74, 813 108" fill="none" stroke="#4F46E5" stroke-width="1.25" stroke-dasharray="3 3" marker-end="url(#p1-arrow-orch)"/>
                </g>

                <!-- Animated Mediator Pulses sitting at exact cubic-bezier midpoints (t = 0.5) -->
                <g data-p1-coord-pulses opacity="0">
                  <circle cx="336.4" cy="71.8" r="3.2" fill="#4F46E5"/>
                  <circle cx="470.1" cy="74.0" r="3.2" fill="#4F46E5"/>
                  <circle cx="603.9" cy="74.0" r="3.2" fill="#4F46E5"/>
                  <circle cx="737.6" cy="71.8" r="3.2" fill="#4F46E5"/>
                </g>

                <rect x="347" y="8" width="380" height="38" rx="19" fill="#FAFAFA" stroke="#E5E5E5" stroke-width="1.1" data-p1-coord-box />
                <!-- Hub / Network Icon -->
                <g transform="translate(364, 18)" stroke="#4F46E5" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="9" cy="9" r="2.4"/>
                  <circle cx="3" cy="4" r="1.4"/>
                  <circle cx="15" cy="4" r="1.4"/>
                  <circle cx="3" cy="14" r="1.4"/>
                  <circle cx="15" cy="14" r="1.4"/>
                  <line x1="4.2" y1="5" x2="7.2" y2="7.4"/>
                  <line x1="13.8" y1="5" x2="10.8" y2="7.4"/>
                  <line x1="4.2" y1="13" x2="7.2" y2="10.6"/>
                  <line x1="13.8" y1="13" x2="10.8" y2="10.6"/>
                </g>
                <text x="390" y="24" font-size="11" font-weight="600" fill="#141413" font-family="Inter, -apple-system, sans-serif" data-p1-coord-title>
                  Isolated State · No Inter-Agent Comms
                </text>
                <text x="390" y="37" font-size="9.5" fill="#737373" font-family="Inter, -apple-system, sans-serif" data-p1-coord-desc>
                  Agents see only local stock and immediate neighbor orders
                </text>
              </g>

              <!-- Flow Direction Legend Captions -->
              <text x="196" y="95" font-size="9" font-weight="600" letter-spacing="0.06em" fill="#7C3AED" font-family="Inter, -apple-system, sans-serif">ORDERS UPSTREAM →</text>
              <text x="878" y="250" text-anchor="end" font-size="9" font-weight="600" letter-spacing="0.06em" fill="#0D9488" font-family="Inter, -apple-system, sans-serif">← SHIPMENTS DOWNSTREAM</text>

              <!-- Upstream Order Flow Arrows (All 4 gaps aligned at y=134) -->
              <g>
                <path d="M 145 134 Q 169 114 191 134" fill="none" stroke="#DDD6FE" stroke-width="1.6" marker-end="url(#p1-arrow-order)"/>
                <path d="M 329 134 Q 353 114 375 134" fill="none" stroke="#C4B5FD" stroke-width="1.8" marker-end="url(#p1-arrow-order)"/>
                <path d="M 513 134 Q 537 114 559 134" fill="none" stroke="#A78BFA" stroke-width="2.0" marker-end="url(#p1-arrow-order)"/>
                <path d="M 697 134 Q 721 114 743 134" fill="none" stroke="#7C3AED" stroke-width="2.2" marker-end="url(#p1-arrow-order)"/>
              </g>

              <!-- Aligned Upstream Order Pills (All at y=84, centered at x = 353, 537, 721) -->
              <g data-p1-order-pills>
                <g transform="translate(331, 84)">
                  <g class="p1-packet-order">
                    <rect x="0" y="0" width="44" height="17" rx="8.5" fill="#F5F3FF" stroke="#C4B5FD" stroke-width="1"/>
                    <text x="22" y="11.8" text-anchor="middle" font-size="9.5" font-weight="600" fill="#5B21B6" font-family="JetBrains Mono, ui-monospace, monospace" data-p1-ord-pill="ret">40u</text>
                  </g>
                </g>
                <g transform="translate(515, 84)">
                  <g class="p1-packet-order">
                    <rect x="0" y="0" width="44" height="17" rx="8.5" fill="#EDE9FE" stroke="#A78BFA" stroke-width="1"/>
                    <text x="22" y="11.8" text-anchor="middle" font-size="9.5" font-weight="600" fill="#4C1D95" font-family="JetBrains Mono, ui-monospace, monospace" data-p1-ord-pill="who">42u</text>
                  </g>
                </g>
                <g transform="translate(699, 84)">
                  <g class="p1-packet-order">
                    <rect x="0" y="0" width="44" height="17" rx="8.5" fill="#DDD6FE" stroke="#7C3AED" stroke-width="1"/>
                    <text x="22" y="11.8" text-anchor="middle" font-size="9.5" font-weight="600" fill="#3B0764" font-family="JetBrains Mono, ui-monospace, monospace" data-p1-ord-pill="dis">45u</text>
                  </g>
                </g>
              </g>

              <!-- Downstream Physical Shipment Arrows (All 4 gaps aligned at y=190) -->
              <g>
                <path d="M 743 190 Q 721 210 697 190" fill="none" stroke="#99F6E4" stroke-width="1.7" marker-end="url(#p1-arrow-ship)"/>
                <path d="M 559 190 Q 537 210 513 190" fill="none" stroke="#99F6E4" stroke-width="1.7" marker-end="url(#p1-arrow-ship)"/>
                <path d="M 375 190 Q 353 210 329 190" fill="none" stroke="#99F6E4" stroke-width="1.7" marker-end="url(#p1-arrow-ship)"/>
                <path d="M 191 190 Q 169 210 145 190" fill="none" stroke="#99F6E4" stroke-width="1.6" marker-end="url(#p1-arrow-ship)"/>
              </g>

              <!-- Aligned Downstream Shipment Pills (All at y=218, centered at x = 721, 537, 353) -->
              <g data-p1-ship-pills>
                <g transform="translate(699, 218)">
                  <g class="p1-packet-ship">
                    <rect x="0" y="0" width="44" height="17" rx="8.5" fill="#F0FDFA" stroke="#5EEAD4" stroke-width="1"/>
                    <text x="22" y="11.8" text-anchor="middle" font-size="9" font-weight="600" fill="#0F766E" font-family="JetBrains Mono, ui-monospace, monospace" data-p1-ship-pill="fac">45u</text>
                  </g>
                </g>
                <g transform="translate(515, 218)">
                  <g class="p1-packet-ship">
                    <rect x="0" y="0" width="44" height="17" rx="8.5" fill="#F0FDFA" stroke="#5EEAD4" stroke-width="1"/>
                    <text x="22" y="11.8" text-anchor="middle" font-size="9" font-weight="600" fill="#0F766E" font-family="JetBrains Mono, ui-monospace, monospace" data-p1-ship-pill="dis">42u</text>
                  </g>
                </g>
                <g transform="translate(331, 218)">
                  <g class="p1-packet-ship">
                    <rect x="0" y="0" width="44" height="17" rx="8.5" fill="#F0FDFA" stroke="#5EEAD4" stroke-width="1"/>
                    <text x="22" y="11.8" text-anchor="middle" font-size="9" font-weight="600" fill="#0F766E" font-family="JetBrains Mono, ui-monospace, monospace" data-p1-ship-pill="who">40u</text>
                  </g>
                </g>
              </g>

              <!-- Node 0: Customer Demand (x=18, y=112, w=124, h=100) -->
              <g transform="translate(18, 112)">
                <rect x="0" y="0" width="124" height="100" rx="10" fill="#FFFFFF" stroke="#E5E5E5" stroke-width="1.2"/>
                <circle cx="24" cy="24" r="12" fill="#F4F4F5"/>
                <!-- User Icon -->
                <g transform="translate(16, 16)" stroke="#52525B" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="8" cy="5.5" r="2.7"/>
                  <path d="M 3 13.5 C 3 10.8, 13 10.8, 13 13.5"/>
                </g>
                <text x="42" y="28" font-size="12.5" font-weight="600" fill="#141413" font-family="Inter, -apple-system, sans-serif">Customer</text>

                <text x="14" y="58" font-size="18" font-weight="700" fill="#141413" font-family="Inter, -apple-system, sans-serif" data-p1-demand-val>40 units</text>
                <rect x="14" y="68" width="96" height="4" rx="2" fill="#F3F4F6"/>
                <rect x="14" y="68" width="48" height="4" rx="2" fill="#A1A1AA"/>

                <text x="14" y="88" font-size="10" font-weight="500" fill="#71717A" font-family="Inter, -apple-system, sans-serif">● Clipped normal</text>
              </g>

              <!-- Node 1: Retailer (x=196, y=112, w=130, h=100) -->
              <g transform="translate(196, 112)" data-p1-role-card="retailer">
                <rect x="0" y="0" width="130" height="100" rx="10" fill="#FFFFFF" stroke="#E5E5E5" stroke-width="1.25" data-p1-card-border="retailer"/>
                <circle cx="24" cy="24" r="12" fill="#F5F3FF"/>
                <!-- Storefront Icon -->
                <g transform="translate(16, 16)" stroke="#7C3AED" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M 2.5 6.5 L 4 3 H 12 L 13.5 6.5 C 13.5 7.8 12.2 8.5 11 8.5 C 9.8 8.5 8.8 7.5 8 7.5 C 7.2 7.5 6.2 8.5 5 8.5 C 3.8 8.5 2.5 7.8 2.5 6.5 Z"/>
                  <path d="M 3.5 8.5 V 13.5 H 12.5 V 8.5"/>
                </g>
                <text x="42" y="28" font-size="12.5" font-weight="600" fill="#141413" font-family="Inter, -apple-system, sans-serif">Retailer</text>

                <text x="14" y="58" font-size="18" font-weight="700" fill="#141413" font-family="Inter, -apple-system, sans-serif" data-p1-bal="retailer">$10,000</text>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#F3F4F6"/>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#8B5CF6" data-p1-bar="retailer"/>

                <text x="14" y="88" font-size="10" font-weight="600" fill="#059669" font-family="Inter, -apple-system, sans-serif" data-p1-state="retailer">● Solvent</text>
              </g>

              <!-- Node 2: Wholesaler (x=380, y=112, w=130, h=100) -->
              <g transform="translate(380, 112)" data-p1-role-card="wholesaler">
                <rect x="0" y="0" width="130" height="100" rx="10" fill="#FFFFFF" stroke="#E5E5E5" stroke-width="1.25" data-p1-card-border="wholesaler"/>
                <circle cx="24" cy="24" r="12" fill="#EFF6FF"/>
                <!-- Warehouse / Boxes Icon -->
                <g transform="translate(16, 16)" stroke="#2563EB" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="2.5" y="8" width="5" height="5" rx="0.8"/>
                  <rect x="8.5" y="8" width="5" height="5" rx="0.8"/>
                  <rect x="5.5" y="2.5" width="5" height="5" rx="0.8"/>
                </g>
                <text x="42" y="28" font-size="12.5" font-weight="600" fill="#141413" font-family="Inter, -apple-system, sans-serif">Wholesaler</text>

                <text x="14" y="58" font-size="18" font-weight="700" fill="#141413" font-family="Inter, -apple-system, sans-serif" data-p1-bal="wholesaler">$10,000</text>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#F3F4F6"/>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#3B82F6" data-p1-bar="wholesaler"/>

                <text x="14" y="88" font-size="10" font-weight="600" fill="#059669" font-family="Inter, -apple-system, sans-serif" data-p1-state="wholesaler">● Solvent</text>
              </g>

              <!-- Node 3: Distributor (x=564, y=112, w=130, h=100) -->
              <g transform="translate(564, 112)" data-p1-role-card="distributor">
                <rect x="0" y="0" width="130" height="100" rx="10" fill="#FFFFFF" stroke="#FCA5A5" stroke-width="1.35" data-p1-card-border="distributor"/>
                <circle cx="24" cy="24" r="12" fill="#FEF2F2"/>
                <!-- Delivery Truck Icon -->
                <g transform="translate(16, 16)" stroke="#DC2626" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="1.5" y="4" width="8.5" height="7" rx="1"/>
                  <path d="M 10 6 H 13 L 14.5 8.5 V 11 H 10 Z"/>
                  <circle cx="4.5" cy="12.2" r="1.3"/>
                  <circle cx="12" cy="12.2" r="1.3"/>
                </g>
                <text x="42" y="28" font-size="12.5" font-weight="600" fill="#141413" font-family="Inter, -apple-system, sans-serif">Distributor</text>

                <text x="14" y="58" font-size="18" font-weight="700" fill="#141413" font-family="Inter, -apple-system, sans-serif" data-p1-bal="distributor">$10,000</text>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#F3F4F6"/>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#EF4444" data-p1-bar="distributor"/>

                <text x="14" y="88" font-size="10" font-weight="600" fill="#059669" font-family="Inter, -apple-system, sans-serif" data-p1-state="distributor">● Solvent · 25/49 1st</text>
              </g>

              <!-- Node 4: Factory (x=748, y=112, w=130, h=100) -->
              <g transform="translate(748, 112)" data-p1-role-card="factory">
                <rect x="0" y="0" width="130" height="100" rx="10" fill="#FFFFFF" stroke="#E5E5E5" stroke-width="1.25" data-p1-card-border="factory"/>
                <circle cx="24" cy="24" r="12" fill="#ECFDF5"/>
                <!-- Factory Icon -->
                <g transform="translate(16, 16)" stroke="#059669" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M 2 13.5 V 7 L 6.5 9.5 V 7 L 11 9.5 V 3.5 H 14 V 13.5 Z"/>
                </g>
                <text x="42" y="28" font-size="12.5" font-weight="600" fill="#141413" font-family="Inter, -apple-system, sans-serif">Factory</text>

                <text x="14" y="58" font-size="18" font-weight="700" fill="#141413" font-family="Inter, -apple-system, sans-serif" data-p1-bal="factory">$10,000</text>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#F3F4F6"/>
                <rect x="14" y="68" width="102" height="4" rx="2" fill="#10B981" data-p1-bar="factory"/>

                <text x="14" y="88" font-size="10" font-weight="600" fill="#059669" font-family="Inter, -apple-system, sans-serif" data-p1-state="factory">● Solvent</text>
              </g>
            </svg>
          </div>
        </div>

        <!-- PART B: Real-Time Growing Curves Chart -->
        <div class="p1-chart-section">
          <div class="p1-chart-header">
            <h4 class="p1-chart-title" id="p1-chart-title" data-p1-chart-title>Cash balance by round</h4>
            <div class="p1-chart-legend">
              <span class="p1-legend-item"><span class="p1-legend-swatch" style="background:#8B5CF6"></span>Retailer</span>
              <span class="p1-legend-item"><span class="p1-legend-swatch" style="background:#3B82F6"></span>Wholesaler</span>
              <span class="p1-legend-item"><span class="p1-legend-swatch" style="background:#EF4444"></span>Distributor</span>
              <span class="p1-legend-item"><span class="p1-legend-swatch" style="background:#10B981"></span>Factory</span>
            </div>
          </div>

          <div class="p1-chart-svg-wrap">
            <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="p1-chart-title" aria-describedby="p1-survival-description">
              <desc id="p1-survival-description">Dashed lines mark mean survival of 63.4 rounds for Standard and 80.8 rounds for Orchestrator.</desc>
              <!-- Horizontal Gridlines -->
              <g class="p1-chart-grid" stroke-width="1">
                <line x2="100%" y1="0%" y2="0%"/>
                <line x2="100%" y1="25%" y2="25%"/>
                <line x2="100%" y1="50%" y2="50%"/>
                <line x2="100%" y1="75%" y2="75%"/>
                <line x2="100%" y1="100%" y2="100%" stroke="#FCA5A5" stroke-dasharray="4 3"/>
              </g>

              <!-- Y-Axis Labels -->
              <g class="p1-chart-axis" text-anchor="end" dominant-baseline="middle">
                <text x="-6" y="0%" data-p1-ylab="4">$12k</text>
                <text x="-6" y="25%" data-p1-ylab="3">$9k</text>
                <text x="-6" y="50%" data-p1-ylab="2">$6k</text>
                <text x="-6" y="75%" data-p1-ylab="1">$3k</text>
                <text x="-6" y="100%" class="p1-chart-zero" data-p1-ylab="0">$0</text>
              </g>

              <!-- Reference Survival Vertical Lines (63.4 Standard vs 80.8 Orchestrator) -->
              <g>
                <line x1="63.4%" y1="-3" x2="63.4%" y2="100%" stroke="#9CA3AF" stroke-width="1" stroke-dasharray="3 3"/>
                <text class="p1-survival-label" x="63.4%" y="-7" text-anchor="end">Standard mean</text>

                <g stroke="#6366F1" stroke-width="1" stroke-dasharray="3 3">
                  <line class="p1-survival-leader" x1="80.8%" y1="-21" x2="80.8%" y2="-3"/>
                  <line x1="80.8%" y1="-3" x2="80.8%" y2="100%"/>
                </g>
                <text class="p1-survival-label is-orchestrator" x="80.8%" y="-7" text-anchor="start">Orchestrator mean</text>
              </g>

              <!-- X-Axis Round Ticks -->
              <g class="p1-chart-axis">
                <text x="0%" y="100%" dy="18">R0</text>
                <text x="25%" y="100%" dy="18" text-anchor="middle">R25</text>
                <text x="50%" y="100%" dy="18" text-anchor="middle">R50</text>
                <text x="75%" y="100%" dy="18" text-anchor="middle">R75</text>
                <text x="100%" y="100%" dy="18" text-anchor="end">R100</text>
              </g>

              <!-- Growing Polylines for the 4 Roles -->
              <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <polyline stroke="#8B5CF6" stroke-width="1.6" vector-effect="non-scaling-stroke" data-p1-line="retailer"/>
                <polyline stroke="#3B82F6" stroke-width="1.6" vector-effect="non-scaling-stroke" data-p1-line="wholesaler"/>
                <polyline stroke="#10B981" stroke-width="1.6" vector-effect="non-scaling-stroke" data-p1-line="factory"/>
                <polyline stroke="#EF4444" stroke-width="2" vector-effect="non-scaling-stroke" data-p1-line="distributor"/>
              </svg>

              <!-- Live Playhead Dots -->
              <circle r="2.8" fill="#8B5CF6" data-p1-dot="retailer"/>
              <circle r="2.8" fill="#3B82F6" data-p1-dot="wholesaler"/>
              <circle r="2.8" fill="#10B981" data-p1-dot="factory"/>
              <circle r="3.6" fill="#EF4444" stroke="#FFFFFF" stroke-width="1" data-p1-dot="distributor"/>
            </svg>
          </div>

          <div class="oai-scrubber-row">
            <span class="oai-scrubber-label">Simulated round</span>
            <input type="range" class="oai-scrubber-slider" min="0" max="100" value="0" data-p1-scrubber aria-label="Simulated round scrubber"/>
            <span class="oai-scrubber-readout" data-p1-scrubber-readout>Round 0 / 100</span>
          </div>

          <div class="oai-sim-footer-actions">
            <div class="oai-sim-actions">
              <button type="button" class="oai-sim-btn" data-p1-action="toggle-play">▷ PLAY</button>
              <button type="button" class="oai-sim-btn is-secondary" data-p1-action="step">STEP +1</button>
              <button type="button" class="oai-sim-btn is-secondary" data-p1-action="reset">↻ RESET</button>
            </div>
          </div>
        </div>
      </div>
    `;

    enhanceCustomDropdowns(mount);

    const els = {
      playBtn: mount.querySelector('[data-p1-action="toggle-play"]'),
      stepBtn: mount.querySelector('[data-p1-action="step"]'),
      resetBtn: mount.querySelector('[data-p1-action="reset"]'),
      archSelect: mount.querySelector("#p1-arch-select"),
      modelSelect: mount.querySelector("#p1-model-select"),
      speedSelect: mount.querySelector("#p1-speed-select"),
      metricSelect: mount.querySelector("#p1-metric-select"),
      statusDot: mount.querySelector("[data-p1-status-dot]"),
      statusText: mount.querySelector("[data-p1-status-text]"),
      coordBox: mount.querySelector("[data-p1-coord-box]"),
      coordTitle: mount.querySelector("[data-p1-coord-title]"),
      coordDesc: mount.querySelector("[data-p1-coord-desc]"),
      coordLines: mount.querySelector("[data-p1-coord-lines]"),
      coordPulses: mount.querySelector("[data-p1-coord-pulses]"),
      demandVal: mount.querySelector("[data-p1-demand-val]"),
      ordPills: {
        ret: mount.querySelector('[data-p1-ord-pill="ret"]'),
        who: mount.querySelector('[data-p1-ord-pill="who"]'),
        dis: mount.querySelector('[data-p1-ord-pill="dis"]')
      },
      shipPills: {
        fac: mount.querySelector('[data-p1-ship-pill="fac"]'),
        dis: mount.querySelector('[data-p1-ship-pill="dis"]'),
        who: mount.querySelector('[data-p1-ship-pill="who"]')
      },
      roles: ["retailer", "wholesaler", "distributor", "factory"].reduce((acc, role) => {
        acc[role] = {
          border: mount.querySelector(`[data-p1-card-border="${role}"]`),
          bal: mount.querySelector(`[data-p1-bal="${role}"]`),
          bar: mount.querySelector(`[data-p1-bar="${role}"]`),
          state: mount.querySelector(`[data-p1-state="${role}"]`),
          line: mount.querySelector(`[data-p1-line="${role}"]`),
          dot: mount.querySelector(`[data-p1-dot="${role}"]`)
        };
        return acc;
      }, {}),
      chartTitle: mount.querySelector("[data-p1-chart-title]"),
      ylabs: [0, 1, 2, 3, 4].map((i) => mount.querySelector(`[data-p1-ylab="${i}"]`)),
      scrubber: mount.querySelector("[data-p1-scrubber]"),
      scrubberReadout: mount.querySelector("[data-p1-scrubber-readout]")
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const roles = Object.keys(els.roles);
    const balanceTemplate = `$${(10000).toLocaleString()}`;
    const readouts = new Map([
      [els.demandVal, "00 units"],
      ...Object.values(els.ordPills).map((value) => [value, "000u"]),
      ...Object.values(els.shipPills).map((value) => [value, "000u"]),
      ...roles.map((role) => [els.roles[role].bal, balanceTemplate])
    ].map(([value, template]) => [value, makeRollingReadout(value, template)]));
    let visible = false;
    let cancelChartAnimation;
    let chartSeries;
    let chartTrajectory;
    let chartMetric;

    function renderChart(round) {
      const lower = Math.floor(round);
      const fraction = round - lower;

      for (const role of roles) {
        const { ys, points, balanceWidths } = chartSeries[role];
        const y = fraction ? ys[lower] + (ys[lower + 1] - ys[lower]) * fraction : ys[lower];
        const width = fraction
          ? balanceWidths[lower] + (balanceWidths[lower + 1] - balanceWidths[lower]) * fraction
          : balanceWidths[lower];
        const history = points.slice(0, lower + 1);
        if (fraction) history.push(`${round.toFixed(2)},${y.toFixed(2)}`);
        els.roles[role].bar.setAttribute("width", width.toFixed(fraction ? 1 : 0));
        els.roles[role].line.setAttribute("points", history.join(" "));
        els.roles[role].dot.setAttribute("cx", `${round.toFixed(2)}%`);
        els.roles[role].dot.setAttribute("cy", `${y.toFixed(2)}%`);
      }
    }

    function updateChart(fromRound, duration) {
      cancelChartAnimation?.();
      const isBalance = state.metric === "balance";

      if (chartMetric !== state.metric) {
        els.chartTitle.textContent = isBalance
          ? "Cash balance by round"
          : "Orders by round";
        const labels = isBalance ? ["$0", "$3k", "$6k", "$9k", "$12k"] : ["0u", "125u", "250u", "375u", "500u"];
        labels.forEach((label, index) => {
          els.ylabs[index].textContent = label;
        });
      }

      if (chartTrajectory !== state.trajectory || chartMetric !== state.metric) {
        chartSeries = Object.fromEntries(roles.map((role) => {
          const ys = state.trajectory.map((item) => {
            const ratio = isBalance ? item.balances[role] / 12000 : item.orders[role] / 500;
            return (1 - Math.min(1, ratio)) * 100;
          });
          const points = ys.map((y, round) => `${round},${y.toFixed(2)}`);
          const balanceWidths = state.trajectory.map(({ balances }) => Math.min(102, Math.round(balances[role] * 102 / 10000)));
          return [role, { ys, points, balanceWidths }];
        }));
        chartTrajectory = state.trajectory;
        chartMetric = state.metric;
      }

      const round = state.round;
      if (duration && fromRound !== round) {
        renderChart(fromRound);
        cancelChartAnimation = animateFrames(duration, (progress) => {
          renderChart(fromRound + (round - fromRound) * progress);
        });
      } else {
        renderChart(round);
      }
    }

    function renderRound({ fromRound = state.round, duration = 0 } = {}) {
      const step = state.trajectory[state.round] || state.trajectory[0];
      const motionDuration = visible && !document.hidden && !reducedMotion.matches ? duration : 0;
      const readoutDuration = Math.min(motionDuration, 145);
      const showReadout = (element, text) => readouts.get(element)(text, readoutDuration);

      // Update Top Architecture Coordination Pill
      if (state.arch === "orchestrator") {
        els.coordBox.setAttribute("fill", "#EEF2FF");
        els.coordBox.setAttribute("stroke", "#A5B4FC");
        els.coordTitle.textContent = "Orchestrator Agent · Mediator Hints Active";
        els.coordTitle.setAttribute("fill", "#312E81");
        els.coordDesc.textContent = "Observes all 4 roles and broadcasts non-binding advisory hints";
        els.coordLines.setAttribute("opacity", "0.85");
        els.coordPulses.setAttribute("opacity", state.round % 2 === 0 ? "0.95" : "0.35");
      } else if (state.arch === "communication" || state.arch === "opencode") {
        els.coordBox.setAttribute("fill", "#ECFDF5");
        els.coordBox.setAttribute("stroke", "#6EE7B7");
        els.coordTitle.textContent = state.arch === "opencode"
          ? P1_CONFIG_META.opencode.label
          : "Inter-Agent Free-Text Communication";
        els.coordTitle.setAttribute("fill", "#065F46");
        els.coordDesc.textContent = "Agents exchange free-text messages between adjacent stages";
        els.coordLines.setAttribute("opacity", "0.65");
        els.coordPulses.setAttribute("opacity", state.round % 2 === 1 ? "0.85" : "0.25");
      } else {
        els.coordBox.setAttribute("fill", "#FAFAFA");
        els.coordBox.setAttribute("stroke", "#E5E5E5");
        els.coordTitle.textContent = "Isolated State · No Inter-Agent Comms";
        els.coordTitle.setAttribute("fill", "#334155");
        els.coordDesc.textContent = "Agents see only local stock and immediate neighbor orders";
        els.coordLines.setAttribute("opacity", "0.18");
        els.coordPulses.setAttribute("opacity", "0");
      }

      // Customer demand box
      showReadout(els.demandVal, `${step.demand} units`);

      // Order & Shipment pills
      showReadout(els.ordPills.ret, `${step.orders.retailer}u`);
      showReadout(els.ordPills.who, `${step.orders.wholesaler}u`);
      showReadout(els.ordPills.dis, `${step.orders.distributor}u`);

      showReadout(els.shipPills.fac, `${step.shipments.factory}u`);
      showReadout(els.shipPills.dis, `${step.shipments.distributor}u`);
      showReadout(els.shipPills.who, `${step.shipments.wholesaler}u`);

      // Update each of the 4 Role Cards
      roles.forEach((role) => {
        const rEl = els.roles[role];
        const bVal = step.balances[role];

        if (bVal <= 0) {
          rEl.bal.setAttribute("fill", "#DC2626");
          rEl.state.textContent = "● Bankrupt ($0)";
          rEl.state.setAttribute("fill", "#DC2626");
          rEl.border.setAttribute("stroke", "#FCA5A5");
          rEl.border.setAttribute("fill", "#FEF2F2");
        } else if (bVal < 2500) {
          rEl.bal.setAttribute("fill", "#B45309");
          rEl.state.textContent = "● Distressed";
          rEl.state.setAttribute("fill", "#B45309");
          rEl.border.setAttribute("stroke", "#FCD34D");
          rEl.border.setAttribute("fill", "#FFFFFF");
        } else {
          rEl.bal.setAttribute("fill", "#141413");
          rEl.state.textContent = role === "distributor" ? "● Solvent · 25/49 1st" : "● Solvent";
          rEl.state.setAttribute("fill", "#059669");
          rEl.border.setAttribute("stroke", role === "distributor" ? "#FCA5A5" : "#E5E5E5");
          rEl.border.setAttribute("fill", "#FFFFFF");
        }
        showReadout(rEl.bal, `$${bVal.toLocaleString()}`);
      });

      // Status pill in toolbar
      const isBankrupt = Boolean(step.bankruptRole);
      els.statusDot.className = `oai-sim-status-dot ${isBankrupt ? "is-bankrupt" : state.playing ? "" : "is-paused"}`;
      els.statusText.textContent = isBankrupt
        ? `Bankrupt (R${step.targetBankruptRound})`
        : "Solvent";

      updateChart(fromRound, motionDuration);

      els.scrubber.value = String(state.round);
      els.scrubberReadout.textContent = `Round ${state.round} / 100`;
    }

    function updatePlayTimer(transition) {
      if (state.timer) {
        clearInterval(state.timer);
        state.timer = null;
      }
      renderRound(transition);
      if (!state.playing) {
        els.playBtn.textContent = "▷ PLAY";
        els.playBtn.classList.remove("is-active");
        return;
      }
      els.playBtn.textContent = "❚❚ PAUSE";
      els.playBtn.classList.add("is-active");

      const intervalMs = state.speed === 10 ? 75 : state.speed === 4 ? 165 : 420;
      state.timer = setInterval(() => {
        if (state.round < 100) {
          const fromRound = state.round;
          state.round += 1;
          renderRound({ fromRound, duration: intervalMs });
        } else {
          state.playing = false;
          updatePlayTimer();
        }
      }, intervalMs);
    }

    // Event Listeners
    els.playBtn.addEventListener("click", () => {
      if (!state.playing && state.round >= 100) {
        state.round = 0;
      }
      state.playing = !state.playing;
      updatePlayTimer();
    });

    els.stepBtn.addEventListener("click", () => {
      state.playing = false;
      const fromRound = state.round;
      state.round = Math.min(100, state.round + 1);
      updatePlayTimer({ fromRound, duration: 180 });
    });

    els.resetBtn.addEventListener("click", () => {
      state.round = 0;
      state.playing = false;
      updatePlayTimer();
    });

    els.archSelect.addEventListener("change", (e) => {
      state.arch = e.target.value;
      state.trajectory = generatePhase1Trajectory(state.arch, state.model);
      state.round = 0;
      state.playing = false;
      updatePlayTimer();
    });

    els.modelSelect.addEventListener("change", (e) => {
      state.model = e.target.value;
      state.trajectory = generatePhase1Trajectory(state.arch, state.model);
      renderRound();
    });

    els.speedSelect.addEventListener("change", (e) => {
      state.speed = Number(e.target.value) || 4;
      if (state.playing) updatePlayTimer();
    });

    els.metricSelect.addEventListener("change", (e) => {
      state.metric = e.target.value;
      renderRound();
    });

    els.scrubber.addEventListener("input", (e) => {
      state.playing = false;
      state.round = Number(e.target.value) || 0;
      updatePlayTimer();
    });

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) renderRound();
    }).observe(mount);
    reducedMotion.addEventListener("change", () => {
      if (reducedMotion.matches) renderRound();
    });

    updatePlayTimer();
  }

  // Expose initializers globally and auto-mount on DOMContentLoaded
  window.initPhase1Simulation = initPhase1Simulation;

  function autoInitAll() {
    if (document.getElementById("phase1-sim-mount")) {
      initPhase1Simulation(document.getElementById("phase1-sim-mount"));
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoInitAll);
  } else {
    autoInitAll();
  }
})();
