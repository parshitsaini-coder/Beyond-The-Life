"use client";
import { LG_FILTER_IDS, LG_SCALES, lgMapDataUri } from "@/components/liquidGlass";

/* Mounted ONCE (app/layout.jsx). Holds the three refraction lenses every glass
   surface points at via backdrop-filter:url(#btl-lg…). Only feImage +
   feComposite + feDisplacementMap — there is deliberately no feGaussianBlur. */
const MAP_X = lgMapDataUri("r");
const MAP_Y = lgMapDataUri("g");

function Lens({ id, scale }) {
  return (
    <filter id={id} x="0" y="0" width="1" height="1" filterUnits="objectBoundingBox"
      primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
      <feImage href={MAP_X} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="mx" />
      <feImage href={MAP_Y} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="my" />
      <feComposite in="mx" in2="my" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="map" />
      <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" />
    </filter>
  );
}

export default function LiquidGlassDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}>
      <defs>
        <Lens id={LG_FILTER_IDS.soft} scale={LG_SCALES.soft} />
        <Lens id={LG_FILTER_IDS.mid} scale={LG_SCALES.mid} />
        <Lens id={LG_FILTER_IDS.strong} scale={LG_SCALES.strong} />
      </defs>
    </svg>
  );
}
