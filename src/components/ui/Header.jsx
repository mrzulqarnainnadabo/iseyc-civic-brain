const MANDATE_URL = "https://2027-street-mandate.vercel.app";
const OBSERVATORY_URL = "https://iseyc-civic-intelligence-observatory.vercel.app";
const DEPARTMENTS = [
  ["Education & Capacity Building", "education"],
  ["Health & Well-being", "health"],
  ["Software & Technology", "software-technology"],
  ["Civic Department", "civic"],
];

/** Official ISEYC seal, product navigation and department entry points. */
export default function Header({ tab, onTab }) {
  const tabs = [
    { id: "overview", label: "Intelligence" },
    { id: "evidence", label: "Ask Civic Brain" },
    { id: "routing", label: "Institutional routing" },
  ];

  return (
    <header role="banner" style={{
      background: "var(--iseyc-forest-deep)",
      borderBottom: "2px solid var(--iseyc-gold)",
      display: "flex",
      flexDirection: "column",
    }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        gap: 12, padding: "10px 14px", maxWidth: 960, width: "100%", margin: "0 auto",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <img src="/iseyc-wordmark.svg" alt="ISEYC — Initiative for Sustainable Evolution for Youth and Community" width={190} height={40}
            style={{ width: "min(190px, 42vw)", height: "auto", objectFit: "contain", flexShrink: 0, background: "#fff", borderRadius: 4, padding: 3 }} />
          <div style={{ minWidth: 0 }}>
            <div className="display" style={{ fontSize: 16, fontWeight: 700, color: "var(--iseyc-cream)", lineHeight: 1.15 }}>Civic Brain</div>
            <div style={{ fontSize: 10, color: "rgba(247,243,233,0.72)", lineHeight: 1.3 }}>National civic intelligence workspace</div>
          </div>
        </div>
        <a href={MANDATE_URL} target="_blank" rel="noopener noreferrer" style={{
          flexShrink: 0, minHeight: 44, display: "inline-flex", alignItems: "center",
          padding: "0 12px", borderRadius: "var(--radius-md)",
          border: "1px solid rgba(196,163,90,0.45)", color: "var(--iseyc-gold-soft)",
          textDecoration: "none", fontSize: 12, fontWeight: 600,
        }}>Mandate ↗</a>
      </div>

      <nav aria-label="Civic Brain modes" style={{
        display: "flex", gap: 0, maxWidth: 960, width: "100%", margin: "0 auto",
        padding: "0 14px", borderTop: "1px solid rgba(247,243,233,0.12)",
      }}>
        {tabs.map((t) => {
          const active = tab === t.id;
          return <button key={t.id} type="button" onClick={() => onTab(t.id)}
            aria-pressed={active}
            style={{
              flex: 1, minHeight: 44, border: "none", background: "transparent",
              color: active ? "var(--iseyc-gold)" : "rgba(247,243,233,0.7)",
              fontWeight: active ? 700 : 500, fontSize: 13, cursor: "pointer",
              borderBottom: active ? "2px solid var(--iseyc-gold)" : "2px solid transparent",
              fontFamily: "var(--font-body)",
            }}>{t.label}</button>;
        })}
      </nav>

      <nav aria-label="ISEYC products and departments" style={{
        borderTop: "1px solid rgba(247,243,233,0.12)", overflowX: "auto",
        maxWidth: 960, width: "100%", margin: "0 auto", padding: "7px 14px",
        display: "flex", alignItems: "center", gap: 12, whiteSpace: "nowrap",
        fontSize: 11,
      }}>
        <span style={{ color: "var(--iseyc-gold)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>ISEYC systems</span>
        <a href={MANDATE_URL} target="_blank" rel="noopener noreferrer" style={{ color: "var(--iseyc-gold-soft)" }}>Mandate</a>
        <span aria-current="page" style={{ color: "#fff", fontWeight: 700 }}>Brain</span>
        <a aria-label="Nigeria Development and Evidence Observatory" href={OBSERVATORY_URL} target="_blank" rel="noopener noreferrer" style={{ color: "var(--iseyc-gold-soft)" }}>NDEO</a>
        <span className="brain-system-nav__divider" aria-hidden="true" style={{ color: "rgba(247,243,233,.35)" }}>|</span>
        {DEPARTMENTS.map(([label, id]) => <a key={id}
          href={OBSERVATORY_URL + "/#/departments/" + id} target="_blank" rel="noopener noreferrer"
          className="brain-system-nav__department" style={{ color: "rgba(247,243,233,.78)" }}>{label}</a>)}
      </nav>
    </header>
  );
}
