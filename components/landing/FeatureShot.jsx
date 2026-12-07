"use client";
import { useEffect, useState } from "react";
import { Scene } from "./Effects";

/* Shows public/features/<slug>.png when it exists, otherwise a drawn app-screen preview. */
export default function FeatureShot({ name, color, still }) {
  const src = `/features/${name.toLowerCase().replace(/ /g, "-")}.png`;
  const [real, setReal] = useState(false);
  useEffect(() => {
    const img = new window.Image();
    img.onload = () => setReal(true);
    img.src = src;
    return () => { img.onload = null; };
  }, [src]);

  return (
    <figure className="shot">
      <div className="shot-bar"><i /><i /><i /><span>BTL / {name}</span></div>
      {real ? <img src={src} alt={`${name} screen in BTL`} loading="lazy" /> : (
        <div className="shot-body">
          <div className="shot-side" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <b key={i} style={i === 0 ? { background: color } : undefined} />)}</div>
          <Scene name={name} color={color} still={still} />
        </div>
      )}
    </figure>
  );
}
