/* ============================================================
   INTELLIGENT & SMART FARM LAND - SHARED LOGIC
   Auth guard, Firebase init, language switching, sidebar, toast
   ============================================================ */

// ============================================================
// FIREBASE CONFIG (reuse from farm.ino project)
// ============================================================
window.FIREBASE_CONFIG = {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "YOUR_AUTH_DOMAIN",
    databaseURL: "YOUR_DATABASE_URL",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_STORAGE_BUCKET",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// ============================================================
// AUTH (simple local-storage based, demo-friendly)
// ============================================================
window.FarmAuth = {
    USERS: [
        { email: "demo@farm.com", password: "farmer123", name: "Ravi Kumar", farm: "Green Valley Farm" },
        { email: "tech@tapza.in", password: "tapza123", name: "Tapza Dev", farm: "Nirmala Smart Farm" },
    ],
    login(email, password) {
        const u = this.USERS.find(x =>
            x.email.toLowerCase() === email.toLowerCase() && x.password === password);
        if (!u) return null;
        const session = { email: u.email, name: u.name, farm: u.farm, ts: Date.now() };
        localStorage.setItem("farm_session", JSON.stringify(session));
        return session;
    },
    logout() {
        localStorage.removeItem("farm_session");
        window.location.href = "login.html";
    },
    current() {
        try { return JSON.parse(localStorage.getItem("farm_session") || "null"); }
        catch { return null; }
    },
    // Redirect to login if not authed. Call at top of protected pages.
    require() {
        const s = this.current();
        if (!s) { window.location.href = "login.html"; return null; }
        return s;
    }
};

// ============================================================
// LANGUAGE SWITCHER
// ============================================================
window.Lang = {
    current: localStorage.getItem("farm_lang") || "en",
    set(lang) {
        if (!["en", "te"].includes(lang)) lang = "en";
        this.current = lang;
        localStorage.setItem("farm_lang", lang);
        document.documentElement.setAttribute("lang", lang);
        document.body.classList.toggle("lang-te", lang === "te");
        this.apply();
        // refresh button state
        document.querySelectorAll("[data-lang-btn]").forEach(b => {
            b.classList.toggle("active", b.dataset.langBtn === lang);
        });
    },
    t(key) {
        const dict = (window.I18N && window.I18N[this.current]) || {};
        return dict[key] || (window.I18N.en && window.I18N.en[key]) || key;
    },
    apply() {
        document.querySelectorAll("[data-i18n]").forEach(el => {
            const key = el.getAttribute("data-i18n");
            el.textContent = this.t(key);
        });
        document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
            const key = el.getAttribute("data-i18n-placeholder");
            el.setAttribute("placeholder", this.t(key));
        });
        document.querySelectorAll("[data-i18n-title]").forEach(el => {
            const key = el.getAttribute("data-i18n-title");
            el.setAttribute("title", this.t(key));
        });
    }
};

// ============================================================
// TOAST
// ============================================================
window.toast = function (msg, type = "ok") {
    let el = document.getElementById("toast");
    if (!el) {
        el = document.createElement("div");
        el.id = "toast";
        document.body.appendChild(el);
    }
    el.className = "";
    if (type === "err") el.classList.add("err");
    if (type === "warn") el.classList.add("warn");
    el.innerHTML = `<i class="fas ${type === 'err' ? 'fa-circle-exclamation' : type === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-check'}"></i> ${msg}`;
    el.classList.add("show");
    clearTimeout(window.__toastT);
    window.__toastT = setTimeout(() => el.classList.remove("show"), 2800);
};

// ============================================================
// SIDEBAR HTML BUILDER (injected into pages)
// ============================================================
window.buildSidebar = function (activeKey) {
    const user = window.FarmAuth.current() || { name: "Guest", farm: "Demo Farm" };
    const initials = (user.name || "?").split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

    const nav = [
        { g: "main" },
        { k: "dashboard", i: "fa-solid fa-gauge-high", label: "nav_dashboard", href: "dashboard.html" },
        { k: "crop", i: "fa-solid fa-seedling", label: "nav_crop", href: "crop-growth.html" },
        { k: "disease", i: "fa-solid fa-magnifying-glass-chart", label: "nav_disease", href: "disease.html" },
        { k: "prediction", i: "fa-solid fa-chart-line", label: "nav_prediction", href: "prediction.html" },
        { k: "weather", i: "fa-solid fa-cloud-sun", label: "nav_weather", href: "weather.html" },
        { g: "tools" },
        { k: "alerts", i: "fa-solid fa-bell", label: "nav_alerts", href: "alerts.html" },
        { k: "diag", i: "fa-solid fa-heart-pulse", label: "nav_diag", href: "diagnostics.html" },
    ];

    return `
<aside class="sidebar" id="sidebar">
    <div class="brand">
        <div class="brand-logo"><i class="fa-solid fa-leaf"></i></div>
        <div class="brand-text" data-i18n="brand">Smart Farm Land</div>
    </div>
    ${nav.map(n => n.g
        ? `<div class="nav-label" data-i18n="nav_${n.g}">${n.g.toUpperCase()}</div>`
        : `<a class="nav-link ${n.k === activeKey ? 'active' : ''}" href="${n.href}">
             <i class="${n.i}"></i><span data-i18n="${n.label}"></span>
           </a>`
    ).join("")}
    <div class="sidebar-footer">
        <div style="color:#fde68a; font-weight:600; font-size:0.85rem; margin-bottom:4px;">${user.name}</div>
        <div style="margin-bottom:10px; opacity:0.8;">${user.farm}</div>
        <button class="btn-logout" onclick="FarmAuth.logout()">
            <i class="fa-solid fa-right-from-bracket"></i>
            <span data-i18n="nav_logout">Logout</span>
        </button>
    </div>
</aside>
    `;
};

// ============================================================
// TOPBAR HTML BUILDER
// ============================================================
window.buildTopbar = function (titleKey, subKey) {
    const user = window.FarmAuth.current() || { name: "Guest" };
    const initials = (user.name || "?").split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
    return `
<header class="topbar">
    <div class="topbar-left">
        <button class="menu-toggle" onclick="document.getElementById('sidebar').classList.toggle('open')">
            <i class="fa-solid fa-bars"></i>
        </button>
        <div class="page-title">
            <span data-i18n="${titleKey}"></span>
            <small data-i18n="${subKey}"></small>
        </div>
    </div>
    <div class="topbar-right">
        <span class="chip hide-mobile" id="liveChip">
            <span class="pulse"></span>
            <span data-i18n="connecting">Connecting…</span>
        </span>
        <div class="lang-toggle" role="group" aria-label="Language">
            <button data-lang-btn="en" onclick="Lang.set('en')">EN</button>
            <button data-lang-btn="te" onclick="Lang.set('te')">తెలుగు</button>
        </div>
        <button class="icon-btn" title="Notifications" onclick="window.location.href='alerts.html'">
            <i class="fa-solid fa-bell"></i>
            <span class="dot" id="notifDot" style="display:none"></span>
        </button>
        <div class="user-pill">
            <div class="avatar">${initials}</div>
            <span class="hide-mobile">${user.name}</span>
        </div>
    </div>
</header>
    `;
};

// ============================================================
// BOOT - inject chrome into protected pages
// ============================================================
window.mountShell = function (activeKey, titleKey, subKey) {
    // Require login on protected pages
    if (!window.FarmAuth.require()) return false;

    // Mount sidebar + topbar if a container is present
    const shell = document.getElementById("shell");
    if (shell) {
        const content = shell.innerHTML;
        shell.innerHTML = `
${window.buildSidebar(activeKey)}
<div class="main">
    ${window.buildTopbar(titleKey, subKey)}
    <main class="content">${content}</main>
</div>`;
    }

    // Apply current language
    window.Lang.set(window.Lang.current);
    return true;
};

// ============================================================
// LIVE STATUS HELPER - updates the "LIVE" chip in topbar
// ============================================================
window.setLiveChip = function (state) {
    const el = document.getElementById("liveChip");
    if (!el) return;
    if (state === "live") {
        el.className = "chip hide-mobile";
        el.innerHTML = `<span class="pulse"></span> <span data-i18n="live">LIVE</span>`;
    } else if (state === "offline") {
        el.className = "chip err hide-mobile";
        el.innerHTML = `<i class="fa-solid fa-plug-circle-xmark"></i> <span data-i18n="offline">Offline</span>`;
    } else {
        el.className = "chip warn hide-mobile";
        el.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span data-i18n="connecting">Connecting</span>`;
    }
    window.Lang.apply();
};

// ============================================================
// TELEGRAM BOT helper (shared across alerts + weather)
// NOTE: demo-embedded token. In production this call would proxy through a server.
// ============================================================
window.TG = {
    TOKEN: "8791567553:AAHTf9mjeAETSlyDjQi16p3ugjZGbukyFIM",
    BOT_NAME: "SmartFarmLand_bot",
    getChatId() {
        try {
            const s = JSON.parse(localStorage.getItem("farm_alerts") || "{}");
            return s.tgChat || "";
        } catch { return ""; }
    },
    async send(message) {
        const chatId = this.getChatId();
        if (!chatId) return { ok: false, reason: "No Chat ID configured. Open Alerts page to set it up." };
        try {
            const res = await fetch(`https://api.telegram.org/bot${this.TOKEN}/sendMessage`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: "HTML" })
            });
            const data = await res.json();
            return { ok: data.ok === true, reason: data.description || "" };
        } catch (e) {
            return { ok: false, reason: e.message };
        }
    }
};

// ============================================================
// DATA SOURCE BADGE - shows exactly where a page's data comes from
// ============================================================
window.dataSourceBadge = function (key) {
    // key: 'live' | 'history' | 'farmer' | 'computed' | 'session'
    const icons = { live: "fa-satellite-dish", history: "fa-database", farmer: "fa-user-pen", computed: "fa-calculator", session: "fa-lock" };
    const colors = { live: "green", history: "blue", farmer: "amber", computed: "violet", session: "blue" };
    return `
<div class="ds-badge ds-${colors[key] || 'green'}" title="Data source">
    <i class="fa-solid ${icons[key] || 'fa-database'}"></i>
    <span><strong data-i18n="data_src">Data source</strong>: <span data-i18n="src_${key}"></span></span>
</div>`;
};

// ============================================================
// SMALL UTILS
// ============================================================
window.fmtTime = (d = new Date()) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
window.fmtDate = (d = new Date()) => d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
window.daysBetween = (a, b) => Math.floor((b - a) / 86400000);
window.clamp = (v, mn, mx) => Math.max(mn, Math.min(mx, v));
