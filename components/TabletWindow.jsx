"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/* ---------------------------------------------------------------------------
   Tablet window — a floating, animated window that shows the dashboard widgets in
   the TABLET layout, on top of whatever view the user is in (phone / tablet /
   desktop). It does NOT switch the app into another mode; closing it leaves the
   page exactly as it was.

   - Opens with a backdrop fade + a springy pop, the widget cards then rise in one by
     one. Closes (X button, Esc, tap outside) with the reverse animation.
   - The widgets are laid out at a "virtual" tablet width (at least 800px) and the
     whole thing is scaled down to fit narrow screens, so on a phone it looks like a
     miniature tablet (same widget style, 2 columns) instead of cramped half-width
     cards. On a wide screen (>= 800px) it is shown at 100%.
   - `children` is a function: children(cols) -> the widget grid for 2 or 3 columns.
--------------------------------------------------------------------------- */

const CLOSE_MS = 300;
const MIN_VIRTUAL_W = 800;

const TW_CSS = `
.btl-tw-root{ position:fixed; inset:0; z-index:99990; display:flex; align-items:center; justify-content:center;
  padding:max(10px, env(safe-area-inset-top,0px)) 10px max(10px, env(safe-area-inset-bottom,0px)); box-sizing:border-box; }
.btl-tw-backdrop{ position:absolute; inset:0; background:rgba(24,26,30,.55); -webkit-backdrop-filter:blur(7px); backdrop-filter:blur(7px);
  animation:btlTwBgIn .32s ease-out both; }
.btl-tw-root.is-closing .btl-tw-backdrop{ animation:btlTwBgOut ${CLOSE_MS}ms ease-in both; }
@keyframes btlTwBgIn{from{opacity:0}to{opacity:1}}
@keyframes btlTwBgOut{from{opacity:1}to{opacity:0}}

.btl-tw-win{ position:relative; display:flex; flex-direction:column; width:min(100%,1180px); height:min(100%,1000px);
  border-radius:18px; overflow:hidden; background:#fffcf2; color:#252422;
  box-shadow:0 30px 80px rgba(0,0,0,.45), 0 0 0 1px rgba(255,255,255,.35) inset;
  transform-origin:50% 100%; animation:btlTwPop .6s cubic-bezier(.2,1.15,.3,1) both; will-change:transform,opacity; }
.btl-tw-root.is-closing .btl-tw-win{ animation:btlTwOut ${CLOSE_MS}ms cubic-bezier(.5,0,.8,.4) both; }
@keyframes btlTwPop{0%{opacity:0;transform:translateY(60px) scale(.82)}60%{opacity:1}100%{opacity:1;transform:translateY(0) scale(1)}}
@keyframes btlTwOut{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(50px) scale(.88)}}

.btl-tw-bar{ flex:0 0 auto; display:flex; align-items:center; gap:10px; height:44px; padding:0 12px; background:#403d39; color:#fffcf2; user-select:none; -webkit-user-select:none; }
.btl-tw-dot{ width:16px; height:16px; border-radius:50%; border:none; padding:0; cursor:pointer; position:relative; flex:0 0 auto; }
.btl-tw-dot.close{ background:#ff5f57; box-shadow:0 0 0 1px rgba(0,0,0,.18) inset; }
.btl-tw-dot.close::before,.btl-tw-dot.close::after{ content:""; position:absolute; left:50%; top:50%; width:8px; height:1.6px; background:#4d0000; border-radius:2px; opacity:.0; transition:opacity .15s; }
.btl-tw-dot.close::before{ transform:translate(-50%,-50%) rotate(45deg); }
.btl-tw-dot.close::after{ transform:translate(-50%,-50%) rotate(-45deg); }
.btl-tw-bar:hover .btl-tw-dot.close::before,.btl-tw-bar:hover .btl-tw-dot.close::after,.btl-tw-dot.close:focus-visible::before,.btl-tw-dot.close:focus-visible::after{ opacity:.85; }
.btl-tw-dot.min{ background:#febc2e; opacity:.55; cursor:default; }
.btl-tw-dot.max{ background:#28c840; opacity:.55; cursor:default; }
.btl-tw-title{ flex:1; text-align:center; font-weight:700; font-size:13px; letter-spacing:.4px; opacity:.92; }
.btl-tw-close-x{ width:30px; height:30px; border-radius:9px; border:none; background:rgba(255,255,255,.12); color:#fffcf2; cursor:pointer; font-size:18px; line-height:1; display:flex; align-items:center; justify-content:center; }
.btl-tw-close-x:active{ transform:scale(.92); }

.btl-tw-body{ position:relative; flex:1 1 auto; min-height:0; overflow-y:auto; overflow-x:hidden; -webkit-overflow-scrolling:touch; overscroll-behavior:contain;
  background:linear-gradient(180deg,#fff8e6 0%,#f4efe3 100%); }
.btl-tw-stage{ position:relative; width:100%; }
.btl-tw-content{ position:absolute; left:0; top:0; transform-origin:0 0; padding:12px; box-sizing:border-box; }
.btl-tw-content > div{ width:100%; }

.btl-tw-content [data-widget-id]{ animation:btlTwTile .55s cubic-bezier(.2,.9,.3,1) both; }
.btl-tw-content [data-widget-id]:nth-child(1){animation-delay:.28s}
.btl-tw-content [data-widget-id]:nth-child(2){animation-delay:.34s}
.btl-tw-content [data-widget-id]:nth-child(3){animation-delay:.40s}
.btl-tw-content [data-widget-id]:nth-child(4){animation-delay:.46s}
.btl-tw-content [data-widget-id]:nth-child(5){animation-delay:.52s}
.btl-tw-content [data-widget-id]:nth-child(6){animation-delay:.58s}
.btl-tw-content [data-widget-id]:nth-child(7){animation-delay:.64s}
.btl-tw-content [data-widget-id]:nth-child(8){animation-delay:.70s}
.btl-tw-content [data-widget-id]:nth-child(n+9){animation-delay:.76s}
@keyframes btlTwTile{0%{opacity:0;transform:translateY(26px) scale(.94)}100%{opacity:1;transform:translateY(0) scale(1)}}

@media (prefers-reduced-motion: reduce){
  .btl-tw-win,.btl-tw-backdrop,.btl-tw-content [data-widget-id]{ animation-duration:.01s !important; animation-delay:0s !important; }
}
`;

export default function TabletWindow({ open, onClose, title = "Tablet View", children }) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [bodyW, setBodyW] = useState(0);
  const [contentH, setContentH] = useState(0);
  const bodyRef = useRef(null);
  const contentRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Mount while open, and stay mounted for the closing animation.
  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return undefined;
    }
    if (!mounted) return undefined;
    setClosing(true);
    const t = setTimeout(() => { setMounted(false); setClosing(false); }, CLOSE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Esc closes; page behind does not scroll while the window is up.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") onCloseRef.current && onCloseRef.current(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  // Measure the window body width and the natural height of the widgets.
  useEffect(() => {
    if (!mounted) return undefined;
    const body = bodyRef.current;
    const content = contentRef.current;
    if (!body || !content || typeof ResizeObserver === "undefined") return undefined;
    const measure = () => {
      setBodyW(body.clientWidth);
      setContentH(content.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(body);
    ro.observe(content);
    return () => ro.disconnect();
  }, [mounted]);

  if (!mounted || typeof document === "undefined") return null;

  const W = bodyW || Math.min(window.innerWidth - 20, 1180);
  const V = W >= MIN_VIRTUAL_W ? W : MIN_VIRTUAL_W; // virtual layout width
  const scale = W / V;
  const cols = V >= 1000 ? 3 : 2;

  return createPortal(
    <div className={"btl-tw-root" + (closing ? " is-closing" : "")} role="dialog" aria-modal="true" aria-label={title}>
      <style>{TW_CSS}</style>
      <div className="btl-tw-backdrop" onClick={() => onClose && onClose()} />
      <div className="btl-tw-win">
        <div className="btl-tw-bar">
          <button type="button" className="btl-tw-dot close" aria-label="Close window" onClick={() => onClose && onClose()} />
          <span className="btl-tw-dot min" aria-hidden="true" />
          <span className="btl-tw-dot max" aria-hidden="true" />
          <div className="btl-tw-title">{title}</div>
          <button type="button" className="btl-tw-close-x" aria-label="Close" onClick={() => onClose && onClose()}>×</button>
        </div>
        <div className="btl-tw-body" ref={bodyRef}>
          <div className="btl-tw-stage" style={{ height: contentH ? Math.ceil(contentH * scale) : undefined }}>
            <div className="btl-tw-content" ref={contentRef} style={{ width: V, transform: scale < 1 ? `scale(${scale})` : undefined }}>
              {children(cols)}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
