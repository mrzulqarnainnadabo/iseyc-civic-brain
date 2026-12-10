const MANDATE_URL = "https://2027-street-mandate.vercel.app";
const OBSERVATORY_URL = "https://iseyc-civic-intelligence-observatory.vercel.app";
const DEPARTMENTS = [
  ["Education & Capacity Building", "education"],
  ["Health & Well-being", "health"],
  ["Software & Technology", "software-technology"],
  ["Civic Department", "civic"],
];

export default function Footer() {
  const linkStyle = { color: "var(--iseyc-gold-soft)", textDecoration: "underline", textUnderlineOffset: 3 };
  return (
    <footer role="contentinfo" style={{
      borderTop: "2px solid var(--iseyc-gold)", background: "var(--iseyc-forest-deep)",
      color: "var(--iseyc-cream)", padding: "18px 14px", fontSize: 12,
    }}>
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
          <img src="/iseyc-wordmark.svg" alt="ISEYC — Initiative for Sustainable Evolution for Youth and Community" width={190} height={40}
            style={{ width: "min(190px, 42vw)", height: "auto", objectFit: "contain", flexShrink: 0, background: "#fff", borderRadius: 4, padding: 3 }} />
          <div>
            <p style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14 }}>Civic Brain</p>
            <p style={{ margin: 0, fontSize: 10, color: "var(--iseyc-gold-soft)", letterSpacing: "0.06em", textTransform: "uppercase" }}>Strictly non-partisan</p>
          </div>
        </div>
        <p style={{ margin: "0 0 12px", color: "rgba(250,249,245,0.78)", lineHeight: 1.45 }}>
          Explains authorized published Civic Mandate records, reviewed community observations and
          source-attributed national evidence. Source dates and geographic limits matter. Institutional
          routing is for human review only; Civic Brain does not contact officials, make legal findings
          or independently verify every claim.
        </p>
        <div style={{ borderTop: "1px solid rgba(250,249,245,.14)", paddingTop: 12, marginTop: 12 }}>
          <p style={{ margin: "0 0 8px", color: "var(--iseyc-gold)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".1em" }}>ISEYC digital systems</p>
          <nav aria-label="ISEYC products" style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px" }}>
            <a href={MANDATE_URL} target="_blank" rel="noopener noreferrer" style={linkStyle}>Civic Mandate Nigeria</a>
            <span aria-current="page" style={{ color: "#fff" }}>Civic Brain</span>
            <a href={OBSERVATORY_URL} target="_blank" rel="noopener noreferrer" style={linkStyle}>Nigeria Development &amp; Evidence Observatory (NDEO)</a>
          </nav>
        </div>
        <div style={{ marginTop: 12 }}>
          <p style={{ margin: "0 0 8px", color: "var(--iseyc-gold)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".1em" }}>Institutional departments</p>
          <nav aria-label="ISEYC departments" style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px" }}>
            {DEPARTMENTS.map(([label, id]) => <a key={id} href={OBSERVATORY_URL + "/departments/" + id}
              target="_blank" rel="noopener noreferrer" style={linkStyle}>{label}</a>)}
          </nav>
        </div>
        <nav aria-label="Methodology and charter" style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", marginTop: 14 }}>
          <a href={OBSERVATORY_URL + "/methodology"} target="_blank" rel="noopener noreferrer" style={linkStyle}>NDEO evidence methodology</a>
          <a href={MANDATE_URL + "/methodology"} target="_blank" rel="noopener noreferrer" style={linkStyle}>Civic Mandate methodology</a>
          <a href={MANDATE_URL + "/about"} target="_blank" rel="noopener noreferrer" style={linkStyle}>Non-partisan charter</a>
          <a href="https://www.iseyc.com.ng" target="_blank" rel="noopener noreferrer" style={linkStyle}>ISEYC website</a>
          <a href="mailto:iseycglobal@gmail.com" style={linkStyle}>Contact</a>
        </nav>
        <p style={{ margin: "14px 0 0", color: "rgba(250,249,245,0.58)", fontSize: 11 }}>
          Understanding Public Needs. Interpreting Evidence. Strengthening Accountability.
        </p>
      </div>
    </footer>
  );
}
