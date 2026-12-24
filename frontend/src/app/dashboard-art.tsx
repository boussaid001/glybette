// Miniature designed mockups for the format tiles and create modal.
// ChipArt renders a miniature designed mockup — the way Canva's chips show
// a tiny poster/slide/phone instead of a bare icon. 44×44 canvas.
export function ChipArt({ scene }: { scene: string }) {
  const ink = "#171821";
  const paper = "#fffdf8";
  const lime = "#a8d916";
  const sky = "#2563eb";
  const coral = "#e0462c";
  switch (scene) {
    case "slides":
      return (
        <>
          <rect x="5" y="9" width="34" height="24" rx="3" fill={paper} stroke={ink} strokeWidth="1.2" />
          <rect x="9" y="13" width="14" height="3.4" rx="1.7" fill={lime} />
          <rect x="9" y="19.5" width="16" height="1.8" rx=".9" fill={ink} opacity=".55" />
          <rect x="9" y="23.5" width="11" height="1.8" rx=".9" fill={ink} opacity=".35" />
          <rect x="29" y="24" width="2.6" height="6" rx=".8" fill={coral} />
          <rect x="32.8" y="20.5" width="2.6" height="9.5" rx=".8" fill={ink} />
          <path d="M8 37h28" stroke={ink} strokeWidth="1.6" strokeLinecap="round" opacity=".3" />
        </>
      );
    case "post":
      return (
        <>
          <rect x="8" y="4" width="28" height="36" rx="4" fill={paper} stroke={ink} strokeWidth="1.2" />
          <circle cx="13.5" cy="10" r="3" fill={sky} />
          <rect x="19" y="8.6" width="11" height="2.6" rx="1.3" fill={ink} opacity=".6" />
          <rect x="11" y="16" width="22" height="14" rx="2" fill={sky} opacity=".85" />
          <circle cx="28" cy="20" r="2.4" fill="#fbf0b8" />
          <path d="m11 28 6-6 4 4 5-5 7 7v2H11Z" fill={ink} opacity=".75" />
          <path d="m16.5 36.6-3.2-3a2 2 0 0 1 2.8-2.8l.4.4.4-.4a2 2 0 0 1 2.8 2.8l-3.2 3Z" fill={coral} />
          <rect x="23" y="33.8" width="7" height="2" rx="1" fill={ink} opacity=".3" />
        </>
      );
    case "story":
      return (
        <>
          <rect x="14" y="2.5" width="16" height="39" rx="4.5" fill={paper} stroke={ink} strokeWidth="1.2" />
          <rect x="16.5" y="5" width="11" height="23" rx="1.6" fill={coral} opacity=".8" />
          <circle cx="27" cy="9" r="1.6" fill="#fbf0b8" />
          <path d="m16.5 24 3.4-4 2.6 3 3-3.6 2 2.6v6H16.5Z" fill={ink} opacity=".7" />
          <rect x="18" y="31" width="8" height="3.4" rx="1.7" fill={ink} opacity=".5" />
          <circle cx="22" cy="38" r="1.6" fill="none" stroke={ink} strokeWidth="1" opacity=".5" />
        </>
      );
    case "poster":
      return (
        <>
          <rect x="10" y="4" width="24" height="36" rx="2.4" fill={paper} stroke={ink} strokeWidth="1.2" />
          <rect x="13.5" y="8" width="17" height="4.4" rx="1" fill={ink} />
          <rect x="13.5" y="14.2" width="10" height="2.2" rx="1.1" fill={ink} opacity=".45" />
          <rect x="13.5" y="19" width="17" height="11" rx="1.4" fill="#a8d916" opacity=".85" />
          <path d="m13.5 28 5-5.5 3.4 3.4 4-4.4 4.6 4.6V30h-17Z" fill={ink} opacity=".7" />
          <circle cx="27.5" cy="22.5" r="1.8" fill={paper} />
          <rect x="13.5" y="34" width="17" height="2.4" rx="1.2" fill={coral} />
        </>
      );
    case "video":
      return (
        <>
          <rect x="4" y="8" width="36" height="26" rx="3.4" fill={paper} stroke={ink} strokeWidth="1.2" />
          <rect x="4" y="8" width="36" height="6" rx="3.4" fill={ink} opacity=".12" />
          <circle cx="8.6" cy="11" r="1.3" fill={coral} />
          <circle cx="12.6" cy="11" r="1.3" fill="#f5d67c" />
          <circle cx="16.6" cy="11" r="1.3" fill={lime} />
          <path d="M19.5 18.5v9l7.8-4.5Z" fill={coral} />
          <rect x="9" y="29" width="26" height="2.4" rx="1.2" fill={ink} opacity=".2" />
          <rect x="9" y="29" width="15" height="2.4" rx="1.2" fill={ink} />
        </>
      );
    case "logo":
      return (
        <>
          <circle cx="22" cy="22" r="15" fill={paper} stroke={ink} strokeWidth="1.2" />
          <circle cx="22" cy="22" r="11.5" fill="none" stroke={ink} strokeWidth=".9" opacity=".4" strokeDasharray="2.4 2.4" />
          <path d="m22 11 2.6 6.2 6.6.6-5 4.4 1.5 6.5-5.7-3.4-5.7 3.4 1.5-6.5-5-4.4 6.6-.6Z" fill={lime} stroke={ink} strokeWidth="1" strokeLinejoin="round" />
        </>
      );
    case "doc":
      return (
        <>
          <path d="M13 4.5h12l6 6v29a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z" fill={paper} stroke={ink} strokeWidth="1.2" />
          <path d="M25 4.5v6h6" fill="none" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="15" y="16" width="12" height="2.2" rx="1.1" fill={ink} opacity=".7" />
          <rect x="15" y="21" width="14" height="1.8" rx=".9" fill={ink} opacity=".4" />
          <rect x="15" y="25.4" width="14" height="1.8" rx=".9" fill={ink} opacity=".4" />
          <rect x="15" y="29.8" width="9" height="1.8" rx=".9" fill={ink} opacity=".4" />
          <rect x="15" y="34.5" width="7" height="2.6" rx="1.3" fill={sky} opacity=".8" />
        </>
      );
    default: // blank
      return (
        <>
          <rect x="7" y="7" width="30" height="30" rx="6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 3.4" />
          <path d="M22 17v10M17 22h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
  }
}

