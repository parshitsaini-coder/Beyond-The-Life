import { AuthProvider } from "@/lib/AuthContext";
import PWARegister from "@/components/PWARegister";
import InstallPrompt from "@/components/InstallPrompt";

export const metadata = {
  title: "Byound The Life",
  description: "Personal life-goals dashboard",
  // ---------------- Step 9 — PWA metadata ----------------
  // manifest.json + apple-mobile-web-app tags are what actually make
  // "Add to Home Screen" available on Android Chrome and iOS Safari.
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BTL",
  },
};

// theme_color also needs to live in Next's viewport export (not metadata)
// per Next 14 App Router — this is what colors the browser chrome/status
// bar once installed. Same #403d39 token as manifest.json and the radial
// redesign's dial color.
export const viewport = {
  themeColor: "#403d39",
};


// Tablet Mode (tablets only). A tablet = a touch device whose SHORT side is 600-999 CSS px.
// On a tablet we (1) make sure the page is at least 800px wide (a real, readable tablet
// layout instead of a zoomed-out 1024px desktop page) and (2) set <html data-btl-tablet="1">,
// which the dashboard's tablet CSS / tablet widget grid key off. The flag is ON by default on
// tablets and can be switched off from the header button (localStorage "btl-tablet-mode" = "0").
// Phones and real desktop browsers are left completely untouched.
const TABLET_VIEWPORT_SCRIPT = `
(function () {
  var MIN_W = 800;
  var KEY = "btl-tablet-mode";
  var FORCE = "btl-tablet-force";
  // Manual switch for testing / odd devices:  open the site with ?tablet=1 (force ON) or ?tablet=0 (off).
  try {
    var q = new URLSearchParams(window.location.search).get("tablet");
    if (q === "1") { window.localStorage.setItem(FORCE, "1"); window.localStorage.setItem(KEY, "1"); }
    else if (q === "0") { window.localStorage.removeItem(FORCE); window.localStorage.setItem(KEY, "0"); }
  } catch (e) {}
  function isTablet() {
    try {
      try { if (window.localStorage.getItem(FORCE) === "1") return true; } catch (e) {}
      var mm = window.matchMedia;
      var touch = (mm && (mm("(pointer: coarse)").matches || mm("(hover: none)").matches)) ||
        /Android|iPad|Tablet/i.test(navigator.userAgent || "");
      var minSide = Math.min(window.screen.width, window.screen.height);
      return !!touch && minSide >= 500 && minSide < 1000;
    } catch (e) { return false; }
  }
  function enabled() {
    try { return window.localStorage.getItem(KEY) !== "0"; } catch (e) { return true; }
  }
  function apply() {
    try {
      var on = isTablet() && enabled();
      var root = document.documentElement;
      var was = root.getAttribute("data-btl-tablet") === "1";
      if (on) root.setAttribute("data-btl-tablet", "1"); else root.removeAttribute("data-btl-tablet");
      // Text/controls size on tablets: the page is laid out ~640px wide and magnified to the screen
      // (zoom 1.0 - 1.4), so text and buttons look big instead of tiny.
      var vw = window.screen.width < MIN_W ? MIN_W : window.screen.width;
      var z = Math.min(1.4, Math.max(1, vw / 640));
      if (on) root.style.setProperty("--btl-tablet-zoom", z.toFixed(2)); else root.style.removeProperty("--btl-tablet-zoom");
      var content = on && window.screen.width < MIN_W
        ? "width=" + MIN_W
        : "width=device-width, initial-scale=1";
      var m = document.querySelector('meta[name="viewport"]');
      if (!m) { m = document.createElement("meta"); m.setAttribute("name", "viewport"); document.head.appendChild(m); }
      if (m.getAttribute("content") !== content) m.setAttribute("content", content);
      if (was !== on) { try { window.dispatchEvent(new Event("btl-tablet-change")); } catch (e) {} }
    } catch (e) {}
  }
  window.__btlApplyViewport = apply;
  apply();
  document.addEventListener("DOMContentLoaded", apply);
  window.addEventListener("orientationchange", function () { setTimeout(apply, 120); });
  window.addEventListener("resize", apply);
})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TABLET_VIEWPORT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;700;800&family=Playfair+Display:wght@400;700;800&family=JetBrains+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
        {/* ---------------- Step 6 — Global Theme Pass (mobile only) ----------------
             The real page background lives here, not just inside BTLDashboard.jsx's own
             rounded card. Desktop's inline `background: "#fffcf2"` below is untouched —
             this is a separate stylesheet rule, gated to <=768px, that only wins because
             of !important (a normal CSS mechanism for overriding inline styles, not a
             hack). Same #c0d6df token BTLDashboard.jsx and the radial components use. */}
        <style>{`
          @media (max-width: 768px) {
            body.btl-app-body { background: #c0d6df !important; }
          }
        `}</style>
      </head>
      <body className="btl-app-body" style={{ margin: 0, background: "#fffcf2", overflow: "hidden", height: "100vh" }}>
        <AuthProvider>{children}</AuthProvider>
        {/* Registers the service worker + shows the "Add to Home Screen"
            banner when the browser fires beforeinstallprompt. Both are
            client-only (no-ops during SSR/build), so this is zero-risk to
            add at the root — every existing page renders exactly the same,
            just with these two invisible-until-relevant components mounted
            alongside it. */}
        <PWARegister />
        <InstallPrompt />
      </body>
    </html>
  );
}
