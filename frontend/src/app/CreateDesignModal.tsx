import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { pic } from "./dashboard-data";
import { createDocument } from "./api";
import { serializeDocument, createDocument as blankDocument, createPage, newId } from "@core/document";
import type { PresentationDocument } from "@core/document";

// Canva's "Create a design" sheet: category rail, live search and
// illustrated format previews — each card is a tiny designed scene,
// not an icon.

type SceneId =
  | "slides" | "doc" | "resume" | "insta" | "story" | "flyer"
  | "reel" | "email" | "yt" | "li" | "pin" | "xpost" | "fb"
  | "wb" | "logo" | "photoedit" | "custom";

// A 160×120 illustrated preview per format — photos are the bundled covers.
function Scene({ id }: { id: SceneId }) {
  const S = {
    slides: (
      <>
        <rect x="14" y="14" width="132" height="88" rx="7" fill="#fff" />
        <rect x="14" y="14" width="132" height="88" rx="7" fill="none" stroke="#e4e4e7" />
        <rect x="24" y="26" width="52" height="9" rx="4.5" fill="#f97316" />
        <rect x="24" y="42" width="40" height="4" rx="2" fill="#d4d4d8" />
        <rect x="24" y="50" width="46" height="4" rx="2" fill="#e4e4e7" />
        <rect x="24" y="58" width="34" height="4" rx="2" fill="#e4e4e7" />
        <circle cx="112" cy="62" r="20" fill="#fdba74" />
        <path d="M112 42a20 20 0 0 1 17 30l-17-10Z" fill="#f97316" />
        <rect x="24" y="74" width="56" height="16" rx="8" fill="#fff7ed" />
        <rect x="30" y="79" width="30" height="6" rx="3" fill="#fb923c" />
      </>
    ),
    doc: (
      <>
        <rect x="45" y="8" width="70" height="104" rx="5" fill="#fff" />
        <rect x="45" y="8" width="70" height="104" rx="5" fill="none" stroke="#e4e4e7" />
        <rect x="55" y="20" width="34" height="7" rx="3.5" fill="#2563eb" />
        {[34, 44, 54, 64, 78, 88, 98].map((y, i) => (
          <rect key={y} x="55" y={y} width={[50, 44, 50, 30, 50, 46, 26][i]} height="3.6" rx="1.8" fill={i % 3 === 2 ? "#e4e4e7" : "#d4d4d8"} />
        ))}
      </>
    ),
    resume: (
      <>
        <rect x="42" y="8" width="76" height="104" rx="5" fill="#fff" />
        <rect x="42" y="8" width="76" height="104" rx="5" fill="none" stroke="#e4e4e7" />
        <rect x="42" y="8" width="26" height="104" rx="5" fill="#6366f1" />
        <rect x="42" y="60" width="26" height="52" fill="#6366f1" />
        <circle cx="55" cy="26" r="9" fill="#c7d2fe" />
        <rect x="47" y="42" width="16" height="3" rx="1.5" fill="#e0e7ff" />
        <rect x="47" y="49" width="12" height="3" rx="1.5" fill="#e0e7ff" opacity=".7" />
        <rect x="74" y="22" width="34" height="5" rx="2.5" fill="#312e81" />
        {[34, 42, 50, 62, 70, 78, 90, 98].map((y, i) => (
          <rect key={y} x="74" y={y} width={[36, 30, 36, 36, 24, 36, 30, 18][i]} height="3.2" rx="1.6" fill={i % 4 === 0 ? "#a5b4fc" : "#e4e4e7"} />
        ))}
      </>
    ),
    insta: (
      <>
        <rect x="40" y="8" width="80" height="104" rx="9" fill="#fff" />
        <rect x="40" y="8" width="80" height="104" rx="9" fill="none" stroke="#e4e4e7" />
        <image href={pic(1015)} x="40" y="8" width="80" height="72" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 9px 9px 0 0)" />
        <circle cx="50" cy="90" r="6" fill="#ec4899" />
        <rect x="60" y="86" width="34" height="4" rx="2" fill="#d4d4d8" />
        <rect x="60" y="94" width="24" height="3" rx="1.5" fill="#e4e4e7" />
        <path d="M48 105c-2-1.6-4-3-4-5a2.6 2.6 0 0 1 4-2.2 2.6 2.6 0 0 1 4 2.2c0 2-2 3.4-4 5Z" fill="#f43f5e" />
        <circle cx="62" cy="103" r="3" fill="none" stroke="#a1a1aa" strokeWidth="1.2" />
        <path d="M95 100l5 5m0-5-5 5" stroke="#a1a1aa" strokeWidth="1.2" strokeLinecap="round" opacity=".0" />
      </>
    ),
    story: (
      <>
        <rect x="52" y="4" width="56" height="112" rx="10" fill="#18181b" />
        <image href={pic(1043)} x="52" y="4" width="56" height="112" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 10px)" />
        <rect x="58" y="10" width="44" height="3" rx="1.5" fill="#fff" opacity=".45" />
        <rect x="58" y="10" width="26" height="3" rx="1.5" fill="#fff" />
        <rect x="58" y="96" width="30" height="5" rx="2.5" fill="#fff" />
        <rect x="58" y="104" width="20" height="4" rx="2" fill="#fff" opacity=".7" />
      </>
    ),
    flyer: (
      <>
        <rect x="48" y="8" width="64" height="104" rx="5" fill="#fbbf24" />
        <rect x="48" y="8" width="64" height="52" rx="5" fill="#111827" />
        <image href={pic(1041)} x="48" y="8" width="64" height="52" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 5px 5px 0 0)" />
        <rect x="56" y="70" width="44" height="8" rx="4" fill="#111827" />
        <rect x="56" y="84" width="36" height="4" rx="2" fill="#92400e" />
        <rect x="56" y="92" width="28" height="4" rx="2" fill="#b45309" opacity=".65" />
        <rect x="56" y="102" width="18" height="6" rx="3" fill="#111827" />
      </>
    ),
    reel: (
      <>
        <rect x="54" y="4" width="52" height="112" rx="12" fill="#18181b" />
        <image href={pic(1019)} x="54" y="4" width="52" height="112" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 12px)" />
        <rect x="54" y="4" width="52" height="112" rx="12" fill="#000" opacity=".25" />
        <circle cx="80" cy="58" r="13" fill="#fff" opacity=".92" />
        <path d="M76.5 51.5v13l11-6.5Z" fill="#18181b" />
        {[84, 94, 104].map((y) => <circle key={y} cx="99" cy={y} r="3.4" fill="#fff" opacity=".9" />)}
      </>
    ),
    email: (
      <>
        <rect x="16" y="18" width="128" height="88" rx="7" fill="#fff" />
        <rect x="16" y="18" width="128" height="88" rx="7" fill="none" stroke="#e4e4e7" />
        <image href={pic(1050)} x="16" y="18" width="128" height="40" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 7px 7px 0 0)" />
        <rect x="26" y="66" width="60" height="7" rx="3.5" fill="#27272a" />
        <rect x="26" y="78" width="86" height="4" rx="2" fill="#d4d4d8" />
        <rect x="26" y="86" width="70" height="4" rx="2" fill="#e4e4e7" />
        <rect x="26" y="96" width="34" height="8" rx="4" fill="#2563eb" />
      </>
    ),
    yt: (
      <>
        <rect x="14" y="22" width="132" height="74" rx="9" fill="#18181b" />
        <image href={pic(1049)} x="14" y="22" width="132" height="74" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 9px)" />
        <circle cx="80" cy="59" r="14" fill="#ef4444" />
        <path d="M75.5 51.5v15l13-7.5Z" fill="#fff" />
        <rect x="118" y="86" width="22" height="8" rx="3" fill="#000" opacity=".75" />
        <rect x="122" y="88.6" width="14" height="2.8" rx="1.4" fill="#fff" />
      </>
    ),
    li: (
      <>
        <rect x="18" y="16" width="124" height="88" rx="8" fill="#fff" />
        <rect x="18" y="16" width="124" height="88" rx="8" fill="none" stroke="#e4e4e7" />
        <image href={pic(1048)} x="18" y="16" width="124" height="44" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 8px 8px 0 0)" />
        <circle cx="40" cy="62" r="12" fill="#fff" />
        <circle cx="40" cy="62" r="10" fill="#0a66c2" />
        <rect x="58" y="58" width="40" height="5" rx="2.5" fill="#27272a" />
        <rect x="30" y="78" width="70" height="4" rx="2" fill="#d4d4d8" />
        <rect x="30" y="86" width="52" height="4" rx="2" fill="#e4e4e7" />
      </>
    ),
    pin: (
      <>
        <rect x="55" y="6" width="50" height="108" rx="10" fill="#fff" />
        <rect x="55" y="6" width="50" height="108" rx="10" fill="none" stroke="#e4e4e7" />
        <image href={pic(1039)} x="55" y="6" width="50" height="76" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 10px 10px 0 0)" />
        <rect x="61" y="88" width="38" height="4" rx="2" fill="#d4d4d8" />
        <rect x="61" y="96" width="28" height="4" rx="2" fill="#e4e4e7" />
        <circle cx="96" cy="74" r="7" fill="#e11d48" />
        <path d="m93.5 74 2.5 2.5 4-4.5" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </>
    ),
    xpost: (
      <>
        <rect x="26" y="20" width="108" height="80" rx="9" fill="#fff" />
        <rect x="26" y="20" width="108" height="80" rx="9" fill="none" stroke="#e4e4e7" />
        <circle cx="42" cy="38" r="9" fill="#18181b" />
        <path d="M37.5 33.5l9 9m0-9-9 9" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="56" y="34" width="34" height="5" rx="2.5" fill="#27272a" />
        <rect x="56" y="42" width="24" height="4" rx="2" fill="#a1a1aa" />
        <rect x="38" y="56" width="84" height="4" rx="2" fill="#d4d4d8" />
        <rect x="38" y="64" width="70" height="4" rx="2" fill="#e4e4e7" />
        <rect x="38" y="80" width="14" height="5" rx="2.5" fill="#f43f5e" opacity=".85" />
        <rect x="58" y="80" width="14" height="5" rx="2.5" fill="#d4d4d8" />
        <rect x="78" y="80" width="14" height="5" rx="2.5" fill="#d4d4d8" />
      </>
    ),
    fb: (
      <>
        <rect x="14" y="24" width="132" height="62" rx="7" fill="#1877f2" />
        <image href={pic(1036)} x="14" y="24" width="132" height="62" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 7px)" />
        <rect x="14" y="24" width="132" height="62" rx="7" fill="#1877f2" opacity=".28" />
        <rect x="40" y="46" width="80" height="9" rx="4.5" fill="#fff" />
        <rect x="54" y="60" width="52" height="5" rx="2.5" fill="#fff" opacity=".8" />
      </>
    ),
    wb: (
      <>
        <rect x="10" y="10" width="140" height="100" rx="8" fill="#fafafa" />
        {Array.from({ length: 7 }).map((_, c) =>
          Array.from({ length: 5 }).map((_, r) => (
            <circle key={`${c}-${r}`} cx={22 + c * 20} cy={20 + r * 20} r="1.1" fill="#d4d4d8" />
          )))}
        <rect x="24" y="24" width="34" height="30" rx="3" fill="#fde68a" transform="rotate(-4 41 39)" />
        <rect x="28" y="31" width="24" height="3" rx="1.5" fill="#a16207" transform="rotate(-4 41 39)" />
        <rect x="66" y="40" width="34" height="30" rx="3" fill="#fbcfe8" transform="rotate(3 83 55)" />
        <path d="M104 78c8-14 20-10 26-20" stroke="#0ea5e9" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M30 84c10 8 26 6 34-4" stroke="#a3c400" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <rect x="104" y="20" width="36" height="24" rx="4" fill="#e0e7ff" transform="rotate(-2 122 32)" />
      </>
    ),
    logo: (
      <>
        <circle cx="80" cy="54" r="34" fill="#a3c400" />
        <circle cx="80" cy="54" r="34" fill="none" stroke="#7a9a00" />
        <path d="m80 32 5.6 13.8 14.6 1.4-11 9.8 3.2 14.4L80 64l-12.4 7.4 3.2-14.4-11-9.8 14.6-1.4Z" fill="#fff" />
        <rect x="56" y="98" width="48" height="6" rx="3" fill="#3f3f46" />
      </>
    ),
    photoedit: (
      <>
        <defs>
          <linearGradient id="pe-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
          <clipPath id="pe-clip"><rect x="20" y="10" width="120" height="76" rx="8" /></clipPath>
          <clipPath id="pe-left"><rect x="20" y="10" width="60" height="76" /></clipPath>
        </defs>
        <rect x="20" y="10" width="120" height="76" rx="8" fill="url(#pe-sky)" />
        <g clipPath="url(#pe-clip)">
          <circle cx="112" cy="30" r="11" fill="#fbbf24" />
          <path d="M20 62l26-26 18 18 14-14 42 42v4H20Z" fill="#14b8a6" />
          <path d="M20 70l22-20 16 16 12-12 50 44v8H20Z" fill="#0d9488" opacity=".8" />
          <rect x="20" y="10" width="60" height="76" fill="#3f3f46" opacity=".72" clipPath="url(#pe-left)" />
        </g>
        <path d="M80 10v76" stroke="#fff" strokeWidth="2.4" />
        <circle cx="80" cy="48" r="9.5" fill="#fff" />
        <path d="m76.5 48-2.5-2.5M76.5 48l-2.5 2.5M83.5 48l2.5-2.5M83.5 48l2.5 2.5" stroke="#334155" strokeWidth="1.4" strokeLinecap="round" />
        <rect x="42" y="92" width="76" height="16" rx="8" fill="#fff" opacity=".95" />
        <rect x="48" y="98.6" width="26" height="2.8" rx="1.4" fill="#d4d4d8" />
        <circle cx="62" cy="100" r="3.4" fill="#0ea5e9" />
        <rect x="82" y="98.6" width="26" height="2.8" rx="1.4" fill="#d4d4d8" />
        <circle cx="98" cy="100" r="3.4" fill="#f59e0b" />
      </>
    ),
    custom: (
      <>
        <rect x="26" y="18" width="108" height="84" rx="10" fill="none" stroke="#94a3b8" strokeWidth="2.4" strokeDasharray="8 6" />
        <path d="M80 46v24m-12-12h24" stroke="#64748b" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="96" y="66" width="52" height="16" rx="8" fill="#f1f5f9" />
        <rect x="102" y="71" width="40" height="6" rx="3" fill="#64748b" />
      </>
    ),
  } as Record<SceneId, React.ReactNode>;

  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="cd-scene">
      {S[id]}
    </svg>
  );
}

type CatIcon = "spark" | "slides" | "heart" | "play" | "poster" | "doc" | "wb" | "email" | "star" | "photo" | "custom";
type Cat = { id: string; label: string; icon: CatIcon; hue: string };
const CATS: Cat[] = [
  { id: "you", label: "For you", icon: "spark", hue: "#8b5cf6" },
  { id: "slides", label: "Presentation", icon: "slides", hue: "#f97316" },
  { id: "social", label: "Social media", icon: "heart", hue: "#ec4899" },
  { id: "video", label: "Video", icon: "play", hue: "#a855f7" },
  { id: "poster", label: "Poster & print", icon: "poster", hue: "#f59e0b" },
  { id: "doc", label: "Doc", icon: "doc", hue: "#2563eb" },
  { id: "wb", label: "Whiteboard", icon: "wb", hue: "#0ea5e9" },
  { id: "email", label: "Email", icon: "email", hue: "#10b981" },
  { id: "logo", label: "Logo", icon: "star", hue: "#a3c400" },
  { id: "photo", label: "Photo editor", icon: "photo", hue: "#14b8a6" },
  { id: "custom", label: "Custom size", icon: "custom", hue: "#94a3b8" },
];

// Small gradient square glyph for the category rail — playful metaphors,
// Canva-style (heart for social, monitor with pie for slides…).
function CatGlyph({ icon, hue }: { icon: CatIcon; hue: string }) {
  const id = `c-${icon}`;
  const w = "#fff";
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="cd-cat-ico">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={hue} />
          <stop offset="100%" stopColor={`color-mix(in srgb, ${hue} 62%, #312e81)`} />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill={`url(#${id})`} />
      {icon === "spark" && (
        <>
          <path d="m11.4 5.2 1.35 3.5 3.7.36-2.85 2.35.9 3.6-3.1-1.9-3.1 1.9.9-3.6-2.85-2.35 3.7-.36Z" fill={w} />
          <path d="m16.6 14.9.62 1.6 1.66.17-1.28 1.05.4 1.61-1.4-.85-1.4.85.4-1.61-1.28-1.05 1.66-.17Z" fill={w} opacity=".85" />
          <circle cx="7" cy="16.6" r="1.1" fill={w} opacity=".7" />
        </>
      )}
      {icon === "slides" && (
        <>
          <rect x="4.6" y="5" width="14.8" height="10" rx="1.8" fill={w} />
          <circle cx="10" cy="10" r="3.1" fill={hue} />
          <path d="M10 6.9a3.1 3.1 0 0 1 2.7 4.7L10 10Z" fill={`color-mix(in srgb, ${hue} 55%, #fff)`} />
          <rect x="14" y="7.6" width="3.4" height="1.5" rx=".75" fill={hue} opacity=".8" />
          <rect x="14" y="10.4" width="3.4" height="1.5" rx=".75" fill={hue} opacity=".5" />
          <path d="M12 15v3.2M9.4 18.4h5.2" stroke={w} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {icon === "heart" && (
        <path d="M12 18.8C7.4 15.6 5 13 5 10.2 5 8.3 6.4 7 8.2 7c1.5 0 2.9.8 3.8 2.1C12.9 7.8 14.3 7 15.8 7c1.8 0 3.2 1.3 3.2 3.2 0 2.8-2.4 5.4-7 8.6Z" fill={w} />
      )}
      {icon === "play" && (
        <>
          <rect x="4" y="5.5" width="16" height="13" rx="2.6" fill={w} />
          <path d="M10.2 9v6l5-3Z" fill={hue} />
          <rect x="6.4" y="15.6" width="5" height="1.3" rx=".65" fill={hue} opacity=".45" />
        </>
      )}
      {icon === "poster" && (
        <>
          <path d="M6.6 4.4h8l2.8 2.8v12a1.4 1.4 0 0 1-1.4 1.4H8a1.4 1.4 0 0 1-1.4-1.4Z" fill={w} />
          <path d="M14.6 4.4v3h2.9" fill={hue} opacity=".7" />
          <rect x="8.4" y="9.6" width="7.2" height="4.4" rx="1" fill={hue} opacity=".85" />
          <rect x="8.4" y="15.8" width="5.4" height="1.4" rx=".7" fill={hue} />
          <rect x="8.4" y="18" width="3.8" height="1.2" rx=".6" fill={hue} opacity=".5" />
        </>
      )}
      {icon === "doc" && (
        <>
          <rect x="7" y="3.6" width="11" height="13" rx="2" fill={w} opacity=".55" transform="rotate(5 12.5 10)" />
          <rect x="5.6" y="6.4" width="11" height="14" rx="2" fill={w} transform="rotate(-3 11 13.4)" />
          <rect x="7.8" y="9.4" width="6.6" height="1.5" rx=".75" fill={hue} transform="rotate(-3 11 13.4)" />
          <rect x="8" y="12.2" width="6.4" height="1.2" rx=".6" fill={hue} opacity=".55" transform="rotate(-3 11 13.4)" />
          <rect x="8.2" y="14.8" width="4.4" height="1.2" rx=".6" fill={hue} opacity=".55" transform="rotate(-3 11 13.4)" />
        </>
      )}
      {icon === "wb" && (
        <>
          <rect x="4" y="4.6" width="16" height="11.4" rx="2" fill={w} />
          <path d="m7 9.6 2-2 2 2 2-2 2.4 2.4" stroke={hue} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="8" cy="13" r=".9" fill={hue} opacity=".6" />
          <path d="M8.5 20 10.2 16m5.3 4L13.8 16" stroke={w} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {icon === "email" && (
        <>
          <rect x="4" y="6" width="16" height="12" rx="2.4" fill={w} />
          <path d="m5.5 7.6 6.5 5.1 6.5-5.1" stroke={hue} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {icon === "star" && (
        <>
          <circle cx="12" cy="12" r="7.6" fill={w} />
          <path d="m12 7.2 1.35 3.3 3.5.3-2.65 2.3.8 3.4L12 14.8l-3 1.7.8-3.4-2.65-2.3 3.5-.3Z" fill={hue} />
        </>
      )}
      {icon === "photo" && (
        <>
          <rect x="4" y="5" width="16" height="14" rx="2.4" fill={w} />
          <circle cx="9" cy="9.6" r="1.6" fill={hue} />
          <path d="m4.5 16.6 4.4-4.6 3 3.1 3.6-3.9 4 4.4v1.9a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5Z" fill={hue} opacity=".85" />
          <path d="m18.2 4.2.5 1.3 1.3.1-1 .9.3 1.3-1.1-.7-1.1.7.3-1.3-1-.9 1.3-.1Z" fill={w} />
        </>
      )}
      {icon === "custom" && (
        <>
          <rect x="6.4" y="6.4" width="11.2" height="11.2" rx="2.4" fill="none" stroke={w} strokeWidth="1.6" strokeDasharray="3 2.4" />
          <path d="M4 4h2.4M4 4v2.4M20 4h-2.4M20 4v2.4M4 20h2.4M4 20v-2.4M20 20h-2.4M20 20v-2.4" stroke={w} strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

type Item = { label: string; size: string; scene: SceneId; cat: string; w: number; h: number };
const FREQ: Item[] = [
  { label: "Mobile video", size: "1080 × 1920", scene: "reel", cat: "video", w: 1080, h: 1920 },
  { label: "Email", size: "600 × 400", scene: "email", cat: "email", w: 600, h: 400 },
  { label: "Instagram post", size: "1080 × 1080", scene: "insta", cat: "social", w: 1080, h: 1080 },
  { label: "Presentation", size: "1920 × 1080", scene: "slides", cat: "slides", w: 1920, h: 1080 },
];
const POPULAR: Item[] = [
  { label: "Presentation (4:3)", size: "1024 × 768", scene: "slides", cat: "slides", w: 1024, h: 768 },
  { label: "Document A4", size: "21 × 29.7 cm", scene: "doc", cat: "doc", w: 794, h: 1123 },
  { label: "Resume A4", size: "21 × 29.7 cm", scene: "resume", cat: "doc", w: 794, h: 1123 },
  { label: "Instagram post (4:5)", size: "1080 × 1350", scene: "insta", cat: "social", w: 1080, h: 1350 },
  { label: "Story", size: "1080 × 1920", scene: "story", cat: "social", w: 1080, h: 1920 },
  { label: "Flyer A4", size: "21 × 29.7 cm", scene: "flyer", cat: "poster", w: 794, h: 1123 },
];
const DIFFERENT: Item[] = [
  { label: "YouTube thumbnail", size: "1280 × 720", scene: "yt", cat: "social", w: 1280, h: 720 },
  { label: "Whiteboard", size: "Infinite canvas", scene: "wb", cat: "wb", w: 1920, h: 1080 },
  { label: "Photo edit", size: "Any size", scene: "photoedit", cat: "photo", w: 1920, h: 1080 },
  { label: "Logo mark", size: "500 × 500", scene: "logo", cat: "logo", w: 500, h: 500 },
  { label: "Facebook cover", size: "820 × 312", scene: "fb", cat: "social", w: 820, h: 312 },
  { label: "Pinterest pin", size: "1000 × 1500", scene: "pin", cat: "social", w: 1000, h: 1500 },
  { label: "LinkedIn banner", size: "1584 × 396", scene: "li", cat: "social", w: 1584, h: 396 },
  { label: "X post", size: "1200 × 675", scene: "xpost", cat: "social", w: 1200, h: 675 },
  { label: "Poster 24×36", size: "24 × 36 in", scene: "flyer", cat: "poster", w: 1152, h: 1728 },
  { label: "Custom size", size: "W × H", scene: "custom", cat: "custom", w: 1920, h: 1080 },
];
const ALL = [...FREQ, ...POPULAR, ...DIFFERENT];

function Card({ item, onPick, i, busy }: { item: Item; onPick: () => void; i: number; busy: boolean }) {
  return (
    <button className={`cd-card ${busy ? "is-busy" : ""}`} type="button" onClick={onPick} style={{ "--i": i } as React.CSSProperties}>
      <span className="cd-card-art" aria-hidden="true"><Scene id={item.scene} /></span>
      <span className="cd-card-label">{item.label}</span>
      <span className="cd-card-size">{busy ? "Creating…" : item.size}</span>
    </button>
  );
}

function Row({ title, items, onPick, busy }: { title: string; items: Item[]; onPick: (i: Item) => void; busy: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setOverflow(el.scrollWidth > el.clientWidth + 8);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items.length]);
  return (
    <section className="cd-section">
      <h3>{title}</h3>
      <div className="cd-rowwrap">
        <div className="cd-row" ref={ref}>
          {items.map((it, i) => <Card key={it.label} item={it} i={i} busy={busy === it.label} onPick={() => onPick(it)} />)}
        </div>
        {overflow && (
          <button className="cd-arrow" type="button" aria-label="Scroll right"
            onClick={() => ref.current?.scrollBy({ left: 430, behavior: "smooth" })}>
            <svg viewBox="0 0 16 16" width="14" height="14"><path d="M5.5 3 10.5 8l-5 5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
      </div>
    </section>
  );
}

export default function CreateDesignModal({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("you");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [onClose]);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle) return ALL.filter((i) => i.label.toLowerCase().includes(needle));
    if (cat === "you") return ALL;
    return ALL.filter((i) => i.cat === cat);
  }, [q, cat]);

  const pick = (item: Item) => {
    if (busy) return;
    setBusy(item.label);
    setError(null);
    const doc: PresentationDocument = {
      ...blankDocument(newId(), item.label),
      width: item.w,
      height: item.h,
      pages: [createPage()],
    };
    createDocument({
      title: item.label,
      type: item.cat,
      width: item.w,
      height: item.h,
      data: serializeDocument(doc),
    })
      .then((created) => {
        onClose();
        navigate(`/editor/${created.id}`);
      })
      .catch(() => {
        setBusy(null);
        setError("Could not create the design — check your connection and try again.");
      });
  };

  return (
    <div className="cd-overlay" role="presentation" onClick={onClose}>
      <div className="cd-modal" role="dialog" aria-modal="true" aria-label="Create a design"
        onClick={(e) => e.stopPropagation()}>
        <div className="cd-head">
          <h2>Create a design</h2>
          <button className="cd-close" type="button" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="15" height="15"><path d="m3.5 3.5 9 9m0-9-9 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          </button>
          <div className="cd-search">
            <svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true">
              <circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="m12.2 12.2 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input ref={inputRef} type="search" placeholder="What do you want to create?"
              value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search design formats" />
          </div>
        </div>

        {error && <p className="cd-error" role="alert">{error}</p>}
        <div className="cd-body">
          <nav className="cd-cats" aria-label="Categories">
            {CATS.map((c) => (
              <button key={c.id} type="button"
                className={`cd-cat ${cat === c.id ? "is-active" : ""}`}
                style={{ "--c": c.hue } as React.CSSProperties}
                onClick={() => { setCat(c.id); setQ(""); }}>
                <CatGlyph icon={c.icon} hue={c.hue} />
                {c.label}
              </button>
            ))}
          </nav>

          <div className="cd-content">
            {q || cat !== "you" ? (
              <section className="cd-section">
                <h3>{q ? (results.length ? `Results for "${q}"` : `No formats for "${q}"`) : CATS.find((c) => c.id === cat)?.label}</h3>
                <div className="cd-grid">
                  {results.map((it, i) => <Card key={it.label} item={it} i={i} busy={busy === it.label} onPick={() => pick(it)} />)}
                </div>
              </section>
            ) : (
              <>
                <Row title="Frequently used" items={FREQ} onPick={pick} busy={busy} />
                <Row title="Popular on Glybette" items={POPULAR} onPick={pick} busy={busy} />
                <Row title="Try something different" items={DIFFERENT} onPick={pick} busy={busy} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
