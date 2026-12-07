import { AuthProvider } from "@/lib/AuthContext";
import PWARegister from "@/components/PWARegister";
import InstallPrompt from "@/components/InstallPrompt";
import { LG_CSS } from "@/components/liquidGlass";
import { TIME_CHIP_CSS } from "@/components/timeChipCss";
import ContrastGuard from "@/components/ContrastGuard";
import { BootLoader } from "@/components/BTLLoadingScreen";

export const metadata = {
  title: "Beyond The Life",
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


// Tablet Mode (button in the dashboard, saved in localStorage "btl-tablet-mode" = "on"):
// on a touch device NARROWER than 800px (a phone) the page is laid out 800px wide and the
// browser scales it to fit the screen, so the full tablet view — header options + widgets —
// shows full screen. Runs in <head> before first paint, so a restart opens straight into it.
// Everything else (tablets, PCs, Tablet Mode off) keeps the normal device-width viewport.
const TABLET_VIEWPORT_SCRIPT = `
(function () {
  var W = 800;
  function on() { try { return localStorage.getItem("btl-tablet-mode") === "on"; } catch (e) { return false; } }
  function coarse() { try { return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } }
  function apply() {
    try {
      var content = on() && coarse() && window.screen.width < W ? "width=" + W : "width=device-width, initial-scale=1";
      var m = document.querySelector('meta[name="viewport"]');
      if (!m) { m = document.createElement("meta"); m.setAttribute("name", "viewport"); document.head.appendChild(m); }
      if (m.getAttribute("content") !== content) m.setAttribute("content", content);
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
    <html lang="en">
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
        {/* Liquid Glass — global safety net: no blur anywhere + solid white surfaces become glass */}
        <style dangerouslySetInnerHTML={{ __html: LG_CSS }} />
        <style dangerouslySetInnerHTML={{ __html: TIME_CHIP_CSS }} />
        <style>{`
          @media (max-width: 768px) {
            body.btl-app-body:not(.btl-tablet-body) { background: #c0d6df !important; }
          }
        `}</style>
      </head>
      <body className="btl-app-body" style={{ margin: 0, background: "#fffcf2", overflow: "hidden", height: "100vh" }}>
        <AuthProvider>{children}</AuthProvider>
        <BootLoader />
        {/* Registers the service worker + shows the "Add to Home Screen"
            banner when the browser fires beforeinstallprompt. Both are
            client-only (no-ops during SSR/build), so this is zero-risk to
            add at the root — every existing page renders exactly the same,
            just with these two invisible-until-relevant components mounted
            alongside it. */}
        <ContrastGuard />
        <PWARegister />
        <InstallPrompt />
      </body>
    </html>
  );
}
