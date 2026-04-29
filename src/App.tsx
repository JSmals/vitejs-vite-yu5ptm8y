import { useState, useEffect, useRef, useCallback } from "react";

// ===================== TYPES =====================
interface GoldData {
  currentPrice: number;
  previousClose: number;
  dayHigh: number;
  dayLow: number;
  change: number;
  changePercent: number;
  lastUpdated: string;
}
interface PricePoint { date: string; price: number; timestamp: number; }
interface Factor {
  name: string; value: string; trend: "up" | "down" | "neutral"; impact: "bullish" | "bearish" | "mixed" | "neutral";
  detail: string; icon: string; live?: boolean; manualOverride?: boolean;
}
interface NewsItem {
  headline: string; source: string; time: string; sentiment: "bullish" | "bearish" | "neutral";
  url?: string; live?: boolean;
}

// ===================== DEFAULTS =====================
const FALLBACK_DATA: GoldData = { currentPrice: 4717.89, previousClose: 4751.42, dayHigh: 4780.0, dayLow: 4695.5, change: -33.53, changePercent: -0.71, lastUpdated: "Fallback data — API not connected" };

const HISTORICAL_PRICES: PricePoint[] = [
  { date: "Jan 2", price: 4332, timestamp: new Date("2026-01-02").getTime() },
  { date: "Jan 8", price: 4520, timestamp: new Date("2026-01-08").getTime() },
  { date: "Jan 15", price: 4780, timestamp: new Date("2026-01-15").getTime() },
  { date: "Jan 22", price: 5100, timestamp: new Date("2026-01-22").getTime() },
  { date: "Jan 28", price: 5400, timestamp: new Date("2026-01-28").getTime() },
  { date: "Feb 5", price: 5180, timestamp: new Date("2026-02-05").getTime() },
  { date: "Feb 12", price: 4950, timestamp: new Date("2026-02-12").getTime() },
  { date: "Feb 19", price: 5050, timestamp: new Date("2026-02-19").getTime() },
  { date: "Feb 26", price: 4900, timestamp: new Date("2026-02-26").getTime() },
  { date: "Mar 5", price: 4750, timestamp: new Date("2026-03-05").getTime() },
  { date: "Mar 12", price: 4600, timestamp: new Date("2026-03-12").getTime() },
  { date: "Mar 20", price: 4700, timestamp: new Date("2026-03-20").getTime() },
  { date: "Mar 27", price: 4540, timestamp: new Date("2026-03-27").getTime() },
  { date: "Apr 1", price: 4580, timestamp: new Date("2026-04-01").getTime() },
  { date: "Apr 4", price: 4620, timestamp: new Date("2026-04-04").getTime() },
  { date: "Apr 7", price: 4656, timestamp: new Date("2026-04-07").getTime() },
  { date: "Apr 8", price: 4802, timestamp: new Date("2026-04-08").getTime() },
  { date: "Apr 9", price: 4743, timestamp: new Date("2026-04-09").getTime() },
  { date: "Apr 10", price: 4771, timestamp: new Date("2026-04-10").getTime() },
  { date: "Apr 13", price: 4718, timestamp: new Date("2026-04-13").getTime() },
  { date: "Apr 17", price: 4868, timestamp: new Date("2026-04-17").getTime() },
  { date: "Apr 19", price: 4784, timestamp: new Date("2026-04-19").getTime() },
];


const DEFAULT_FACTORS: Factor[] = [
  { name: "US Inflation (CPI)", value: "3.3%", trend: "up", impact: "bullish", detail: "March CPI surged to 3.3% YoY — highest since May 2024. Energy costs from Middle East conflict are the primary driver.", icon: "📈" },
  { name: "Fed Funds Rate", value: "4.50%", trend: "neutral", impact: "mixed", detail: "The Federal Reserve has held rates steady. Markets price a 30% chance of a 25bp cut by December.", icon: "🏦" },
  { name: "US Dollar Index (DXY)", value: "Weakening", trend: "down", impact: "bullish", detail: "The dollar has softened amid ceasefire hopes and weaker economic data.", icon: "💵" },
  { name: "10-Year Treasury Yield", value: "4.25%", trend: "down", impact: "bullish", detail: "Treasury yields declining as markets anticipate rate cuts. Lower yields support gold.", icon: "📊" },
  { name: "Unemployment Rate", value: "4.1%", trend: "up", impact: "bullish", detail: "Rising unemployment signals economic weakness, boosting gold's safe-haven appeal.", icon: "👷" },
  { name: "Central Bank Buying", value: "Record High", trend: "up", impact: "bullish", detail: "Central banks continue record gold purchases in 2026, diversifying away from USD.", icon: "🏛️" },
  { name: "Oil Prices (WTI)", value: "Surging", trend: "up", impact: "mixed", detail: "Strait of Hormuz disruptions driving energy prices higher.", icon: "🛢️" },
  { name: "Geopolitical Risk", value: "Extreme", trend: "up", impact: "bullish", detail: "US Hormuz blockade plans after failed Iran talks. Israeli strikes on Lebanon continue.", icon: "🌍" },
];

const FALLBACK_NEWS: NewsItem[] = [
  { time: "2h ago", headline: "Gold drops toward $4,700 as US announces Strait of Hormuz blockade", source: "Trading Economics", sentiment: "bearish" },
  { time: "3d ago", headline: "US CPI surges to 3.3% — highest since May 2024 on energy cost spike", source: "Market Watch", sentiment: "bullish" },
  { time: "4d ago", headline: "Gold edges up to $4,780 on weaker dollar, rate cut hopes", source: "Reuters", sentiment: "bullish" },
  { time: "5d ago", headline: "US-Iran ceasefire eases oil prices temporarily, gold steadies above $4,700", source: "Bloomberg", sentiment: "neutral" },
  { time: "6d ago", headline: "VP Vance heads to Islamabad for diplomatic talks with Iran", source: "AP News", sentiment: "neutral" },
  { time: "1w ago", headline: "Central banks sustain record gold purchases in Q1 2026", source: "World Gold Council", sentiment: "bullish" },
];

// ===================== SENTIMENT ANALYSIS =====================
const BULLISH_WORDS = ["surge", "surges", "rally", "rallies", "gain", "gains", "rise", "rises", "climbs", "jumps", "soars", "record high", "bullish", "buying", "demand", "safe-haven", "safe haven", "weak dollar", "rate cut", "inflation hedge", "all-time high"];
const BEARISH_WORDS = ["drop", "drops", "fall", "falls", "decline", "declines", "slump", "tumble", "crash", "sell-off", "selloff", "bearish", "strong dollar", "rate hike", "hawkish", "profit-taking", "losses", "slides", "plunge"];

function analyzeSentiment(title: string): "bullish" | "bearish" | "neutral" {
  const lower = title.toLowerCase();
  let bullScore = 0, bearScore = 0;
  BULLISH_WORDS.forEach((w) => { if (lower.includes(w)) bullScore++; });
  BEARISH_WORDS.forEach((w) => { if (lower.includes(w)) bearScore++; });
  if (bullScore > bearScore) return "bullish";
  if (bearScore > bullScore) return "bearish";
  return "neutral";
}

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return `${Math.floor(diffDay / 7)}w ago`;
}

// ===================== LOCAL STORAGE =====================
const STORAGE_KEY = "gold-tracker-manual-factors";
function loadManualOverrides(): Record<number, Partial<Factor>> {
  try { const s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : {}; } catch { return {}; }
}
function saveManualOverrides(o: Record<number, Partial<Factor>>) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(o)); } catch {}
}

// ===================== FRED API =====================
async function fetchFredSeries(id: string, key: string): Promise<{ value: number; date: string } | null> {
  try {
    const url = `https://corsproxy.io/?${encodeURIComponent(`https://api.stlouisfed.org/fred/series/observations?series_id=${id}&api_key=${key}&file_type=json&sort_order=desc&limit=5`)}`;
    if (!res.ok) return null;
    const json = await res.json();
    for (const obs of json.observations || []) { if (obs.value && obs.value !== ".") return { value: parseFloat(obs.value), date: obs.date }; }
    return null;
  } catch { return null; }
}

// ===================== NEWS HOOK =====================
function useNews() {
  const [news, setNews] = useState<NewsItem[]>(FALLBACK_NEWS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const apiKey = import.meta.env.VITE_NEWS_API_KEY;
      if (!apiKey) throw new Error("No news API key");

      const TRUSTED_DOMAINS = [
        "reuters.com", "bloomberg.com", "cnbc.com", "ft.com",
        "wsj.com", "marketwatch.com", "investing.com", "kitco.com",
        "tradingeconomics.com", "financialtimes.com", "barrons.com",
        "seekingalpha.com", "zerohedge.com", "goldprice.org",
        "mining.com", "bullionvault.com", "spglobal.com",
        "bbc.com", "apnews.com", "aljazeera.com"
      ];

      const GOLD_KEYWORDS = ["gold price", "gold prices", "xau", "bullion", "gold market", "gold futures", "gold trading", "gold demand", "gold supply", "gold reserve", "gold etf", "gold mining", "precious metal", "safe-haven", "gold rally", "gold drops", "gold falls", "gold surges", "gold rises", "spot gold", "ounce", "gold forecast", "gold analysis", "gold outlook", "gold investor", "gold bar", "gold coin", "central bank gold", "gold standard", "inflation gold", "rate cut gold", "gold hits", "gold climbs", "gold slips", "gold edges", "gold steady", "gold holds", "gold retreats", "gold gains", "gold losses"];
      const EXCLUDE_KEYWORDS = ["gold coast", "golden state", "gold medal", "golden globe", "goldfish", "golden gate", "marigold", "golden retriever", "gold rush tv", "olympic gold", "wow classic", "world of warcraft", "video game", "gaming", "fifa", "fortnite", "minecraft", "sandals", "jewelry", "jewellery", "fashion", "shoes", "dress", "outfit", "wedding", "necklace", "bracelet", "earring", "cardi b", "kardashian", "celebrity"];

      const res = await fetch(`https://newsdata.io/api/1/latest?apikey=${apiKey}&q=gold%20price&language=en&size=10`);
      if (!res.ok) throw new Error(`News API error: ${res.status}`);
      const json = await res.json();

      if (json.results && json.results.length > 0) {
        const mapped: NewsItem[] = json.results
        .filter((item: any) => {
          if (!item.title) return false;
          const lower = item.title.toLowerCase();
          if (EXCLUDE_KEYWORDS.some((w) => lower.includes(w))) return false;
          return lower.includes("gold") || lower.includes("xau") || lower.includes("bullion") || lower.includes("precious metal");
        })
          .slice(0, 8)
          .map((item: any) => ({
            headline: item.title,
            source: item.source_name || item.source_id || "Unknown",
            time: item.pubDate ? timeAgo(item.pubDate) : "Recently",
            sentiment: analyzeSentiment(item.title),
            url: item.link || undefined,
            live: true,
          }));
        if (mapped.length > 0) {
          setNews(mapped);
        } else {
          throw new Error("No relevant articles found");
        }
      } else {
        throw new Error("Empty response");
      }
    } catch (err: any) {
      setError(err.message);
      setNews(FALLBACK_NEWS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
    const interval = setInterval(fetchNews, 15 * 60 * 1000); // Refresh every 15 min
    return () => clearInterval(interval);
  }, [fetchNews]);

  return { news, loading, error, refetch: fetchNews };
}

// ===================== FACTORS HOOK =====================
function useFactors() {
  const [factors, setFactors] = useState<Factor[]>(DEFAULT_FACTORS);
  const [loading, setLoading] = useState(true);
  const [manualOverrides, setManualOverrides] = useState<Record<number, Partial<Factor>>>(loadManualOverrides);

  const applyOverrides = (base: Factor[]): Factor[] => base.map((f, i) => manualOverrides[i] ? { ...f, ...manualOverrides[i], manualOverride: true } : f);

  const fetchFactors = useCallback(async () => {
    setLoading(true);
    const fredKey = import.meta.env.VITE_FRED_API_KEY;
    if (!fredKey) { setFactors(applyOverrides(DEFAULT_FACTORS)); setLoading(false); return; }
    try {
      const [cpi, fedRate, dxy, t10y, unemp, oil] = await Promise.all([
        fetchFredSeries("CPIAUCSL", fredKey), fetchFredSeries("FEDFUNDS", fredKey), fetchFredSeries("DTWEXBGS", fredKey),
        fetchFredSeries("DGS10", fredKey), fetchFredSeries("UNRATE", fredKey), fetchFredSeries("DCOILWTICO", fredKey),
      ]);
      setFactors(() => {
        const u = [...DEFAULT_FACTORS];
        if (cpi) u[0] = { ...u[0], value: `Index: ${cpi.value.toFixed(1)}`, detail: `Latest CPI index: ${cpi.value.toFixed(1)} as of ${cpi.date}. Rising due to energy costs from Middle East conflict.`, live: true };
        if (fedRate) { const r = fedRate.value; u[1] = { ...u[1], value: `${r.toFixed(2)}%`, trend: r > 4.5 ? "up" : r < 4.5 ? "down" : "neutral", impact: r > 4.5 ? "bearish" : r < 4.5 ? "bullish" : "mixed", detail: `Fed Funds Rate: ${r.toFixed(2)}% as of ${fedRate.date}. ${r > 4.5 ? "Higher rates create headwinds for gold." : r < 4.5 ? "Lower rates are bullish for gold." : "Rates steady, markets watching inflation."}`, live: true }; }
        if (dxy) { const v = dxy.value; u[2] = { ...u[2], value: `${v.toFixed(2)}`, trend: v > 105 ? "up" : "down", impact: v > 105 ? "bearish" : "bullish", detail: `Dollar Index: ${v.toFixed(2)} as of ${dxy.date}. ${v > 105 ? "Strong dollar pressures gold." : "Weak dollar supports gold."}`, live: true }; }
        if (t10y) { const y = t10y.value; u[3] = { ...u[3], value: `${y.toFixed(2)}%`, trend: y > 4.5 ? "up" : "down", impact: y > 4.5 ? "bearish" : "bullish", detail: `10Y Treasury: ${y.toFixed(2)}% as of ${t10y.date}. ${y > 4.5 ? "Higher yields compete with gold." : "Lower yields support gold."}`, live: true }; }
        if (unemp) { const r = unemp.value; u[4] = { ...u[4], value: `${r.toFixed(1)}%`, trend: r > 4.0 ? "up" : "down", impact: r > 4.0 ? "bullish" : "bearish", detail: `Unemployment: ${r.toFixed(1)}% as of ${unemp.date}. ${r > 4.0 ? "Rising unemployment boosts gold appeal." : "Low unemployment reduces safe-haven demand."}`, live: true }; }
        if (oil) { const o = oil.value; u[6] = { ...u[6], value: `$${o.toFixed(2)}/bbl`, trend: o > 80 ? "up" : "down", impact: "mixed", detail: `WTI Oil: $${o.toFixed(2)}/bbl as of ${oil.date}. ${o > 90 ? "Surging oil raises inflation — mixed for gold." : "Elevated oil supports inflation hedge."}`, live: true }; }
        return applyOverrides(u);
      });
    } catch { setFactors(applyOverrides(DEFAULT_FACTORS)); }
    finally { setLoading(false); }
  }, [manualOverrides]);

  const updateManualFactor = (i: number, updates: Partial<Factor>) => {
    const o = { ...manualOverrides, [i]: { ...manualOverrides[i], ...updates } };
    setManualOverrides(o); saveManualOverrides(o);
    setFactors((prev) => { const u = [...prev]; u[i] = { ...u[i], ...updates, manualOverride: true }; return u; });
  };
  const clearManualOverride = (i: number) => {
    const o = { ...manualOverrides }; delete o[i]; setManualOverrides(o); saveManualOverrides(o); fetchFactors();
  };

  useEffect(() => { fetchFactors(); const iv = setInterval(fetchFactors, 30 * 60 * 1000); return () => clearInterval(iv); }, [fetchFactors]);
  return { factors, loading, refetch: fetchFactors, updateManualFactor, clearManualOverride };
}

// ===================== TIME FILTER =====================
function filterByTimeRange(data: PricePoint[], range: string): PricePoint[] {
  const now = Date.now();
  const c: Record<string, number> = { "1W": 604800000, "1M": 2592000000, "3M": 7776000000, YTD: now - new Date("2026-01-01").getTime() };
  if (!c[range]) return data;
  const f = data.filter((d) => d.timestamp >= now - c[range]);
  return f.length >= 2 ? f : data.slice(-2);
}

// ===================== GOLD PRICE HOOK =====================
function useGoldPrice() {
  const [data, setData] = useState<GoldData>(FALLBACK_DATA);
  const [priceHistory, setPriceHistory] = useState<PricePoint[]>(HISTORICAL_PRICES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const historyLoaded = useRef(false);

  // Load hard coded data
  
  const fetchPrice = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const k = import.meta.env.VITE_GOLD_API_KEY;
      if (!k) throw new Error("No API key");
      const res = await fetch("https://www.goldapi.io/api/XAU/USD", { headers: { "x-access-token": k, "Content-Type": "application/json" } });
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const j = await res.json(); const now = new Date();
      setData({ currentPrice: j.price, previousClose: j.prev_close_price || j.price - j.ch, dayHigh: j.high_price || j.price, dayLow: j.low_price || j.price, change: j.ch || 0, changePercent: j.chp || 0,
        lastUpdated: `${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} — LIVE` });
      const dl = now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const tl = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      const np: PricePoint = { date: `${dl} ${tl}`, price: j.price, timestamp: now.getTime() };
      setPriceHistory((prev) => {
        const last = prev[prev.length - 1];
        if (last && Math.abs(last.timestamp - np.timestamp) < 120000) return [...prev.slice(0, -1), np];
        const u = [...prev, np]; return u.length > 200 ? u.slice(-200) : u;
      });
    } catch (e: any) { setError(e.message); setData(FALLBACK_DATA); }
    finally { setLoading(false); }
  }, []);

    // No auto-fetch — only manual via Refresh button
  return { data, priceHistory, loading, error, refetch: fetchPrice };
}

// ===================== ADMIN PANEL =====================
function AdminPanel({ factors, onUpdate, onClear, onClose }: { factors: Factor[]; onUpdate: (i: number, u: Partial<Factor>) => void; onClear: (i: number) => void; onClose: () => void }) {
  const [ei, setEi] = useState<number | null>(null);
  const [form, setForm] = useState({ value: "", trend: "neutral" as Factor["trend"], impact: "neutral" as Factor["impact"], detail: "" });
  const startEdit = (i: number) => { setEi(i); setForm({ value: factors[i].value, trend: factors[i].trend, impact: factors[i].impact, detail: factors[i].detail }); };
  const save = () => { if (ei === null) return; onUpdate(ei, form); setEi(null); };
  const iStyle = { width: "100%", padding: "8px 10px", fontSize: "13px", background: "#1a1a1a", border: "1px solid #333", borderRadius: "6px", color: "#e0d6c2", fontFamily: "'DM Mono', monospace", outline: "none" } as const;
  const lStyle = { fontSize: "10px", color: "#666", fontFamily: "'DM Mono', monospace", textTransform: "uppercase" as const, letterSpacing: "0.5px", marginBottom: "4px", display: "block" };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 1000, display: "flex", justifyContent: "center", alignItems: "flex-start", padding: "40px 20px", overflowY: "auto" }}>
      <div style={{ background: "#111", border: "1px solid #222", borderRadius: "14px", padding: "28px", maxWidth: "600px", width: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <div><h2 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#c8a24e" }}>⚙ Admin Panel</h2><p style={{ margin: "4px 0 0", fontSize: "12px", color: "#666", fontFamily: "'DM Mono', monospace" }}>Edit price factors manually</p></div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "#666", fontSize: "24px", cursor: "pointer" }}>✕</button>
        </div>
        {ei === null ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {factors.map((f, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: "#0a0a0a", borderRadius: "8px", border: "1px solid #1a1a1a" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1 }}>
                  <span style={{ fontSize: "18px" }}>{f.icon}</span>
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "#e0d6c2", display: "flex", alignItems: "center", gap: "6px" }}>
                      {f.name}
                      {f.live && <span style={{ fontSize: "8px", background: "#4caf5020", color: "#4caf50", padding: "1px 5px", borderRadius: "3px", fontFamily: "'DM Mono', monospace" }}>LIVE</span>}
                      {f.manualOverride && <span style={{ fontSize: "8px", background: "#c8a24e20", color: "#c8a24e", padding: "1px 5px", borderRadius: "3px", fontFamily: "'DM Mono', monospace" }}>EDITED</span>}
                    </div>
                    <div style={{ fontSize: "11px", color: "#777", fontFamily: "'DM Mono', monospace" }}>{f.value}</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button onClick={() => startEdit(i)} style={{ padding: "5px 12px", fontSize: "11px", fontWeight: 600, fontFamily: "'DM Mono', monospace", background: "#c8a24e15", color: "#c8a24e", border: "1px solid #c8a24e33", borderRadius: "5px", cursor: "pointer" }}>Edit</button>
                  {f.manualOverride && <button onClick={() => onClear(i)} style={{ padding: "5px 10px", fontSize: "11px", fontWeight: 600, fontFamily: "'DM Mono', monospace", background: "#e0525215", color: "#e05252", border: "1px solid #e0525233", borderRadius: "5px", cursor: "pointer" }}>Reset</button>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
              <span style={{ fontSize: "22px" }}>{factors[ei].icon}</span>
              <span style={{ fontSize: "16px", fontWeight: 700, color: "#e0d6c2" }}>{factors[ei].name}</span>
            </div>
            <div><label style={lStyle}>Value</label><input style={iStyle} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></div>
            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}><label style={lStyle}>Trend</label><select style={{ ...iStyle, cursor: "pointer" }} value={form.trend} onChange={(e) => setForm({ ...form, trend: e.target.value as any })}><option value="up">↑ Up</option><option value="down">↓ Down</option><option value="neutral">→ Neutral</option></select></div>
              <div style={{ flex: 1 }}><label style={lStyle}>Impact</label><select style={{ ...iStyle, cursor: "pointer" }} value={form.impact} onChange={(e) => setForm({ ...form, impact: e.target.value as any })}><option value="bullish">Bullish</option><option value="bearish">Bearish</option><option value="mixed">Mixed</option><option value="neutral">Neutral</option></select></div>
            </div>
            <div><label style={lStyle}>Detail</label><textarea style={{ ...iStyle, minHeight: "100px", resize: "vertical" }} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} /></div>
            <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
              <button onClick={save} style={{ flex: 1, padding: "10px", fontSize: "13px", fontWeight: 700, background: "linear-gradient(135deg, #c8a24e, #8b6914)", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer" }}>Save</button>
              <button onClick={() => setEi(null)} style={{ padding: "10px 20px", fontSize: "13px", fontWeight: 600, background: "transparent", color: "#666", border: "1px solid #333", borderRadius: "8px", cursor: "pointer" }}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================== CHART COMPONENTS =====================
function MiniChart({ data, width = 180, height = 48 }: { data: { price: number }[]; width?: number; height?: number }) {
  const p = data.map((d) => d.price); const mn = Math.min(...p), mx = Math.max(...p), r = mx - mn || 1;
  const id = `m-${p.length}-${Math.round(p[0])}`; const isUp = p[p.length - 1] >= p[0];
  const pts = p.map((v, i) => `${(i / (p.length - 1)) * width},${height - ((v - mn) / r) * (height - 8) - 4}`).join(" ");
  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={isUp ? "#c8a24e" : "#b44040"} stopOpacity="0.25" /><stop offset="100%" stopColor={isUp ? "#c8a24e" : "#b44040"} stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,${height} ${pts} ${width},${height}`} fill={`url(#${id})`} />
      <polyline points={pts} fill="none" stroke={isUp ? "#c8a24e" : "#b44040"} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function PriceChart({ data, width = 700, height = 260 }: { data: PricePoint[]; width?: number; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const p = data.map((d) => d.price); const mn = Math.min(...p) - 60, mx = Math.max(...p) + 60, rng = mx - mn;
  const pL = 60, pR = 20, pT = 20, pB = 36, cw = width - pL - pR, ch = height - pT - pB;
  const pts = p.map((v, i) => ({ x: pL + (i / (p.length - 1)) * cw, y: pT + ch - ((v - mn) / rng) * ch, price: v, label: data[i].date }));
  const lp = pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x},${pt.y}`).join(" ");
  const ap = `${lp} L${pts[pts.length - 1].x},${pT + ch} L${pts[0].x},${pT + ch} Z`;
  const yl = Array.from({ length: 5 }, (_, i) => { const v = mn + (rng / 4) * i; return { val: Math.round(v), y: pT + ch - ((v - mn) / rng) * ch }; });
  const li = data.length <= 10 ? 1 : data.length <= 20 ? 2 : Math.ceil(data.length / 10);
  const last = pts.length - 1;

  return (
    <svg ref={ref} viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto", display: "block" }}
      onMouseMove={(e) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; const mx = ((e.clientX - r.left) / r.width) * width; let c = 0, cd = Infinity; pts.forEach((pt, i) => { const d = Math.abs(pt.x - mx); if (d < cd) { cd = d; c = i; } }); setHover(c); }}
      onMouseLeave={() => setHover(null)}>
      <defs><linearGradient id="af" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c8a24e" stopOpacity="0.18" /><stop offset="100%" stopColor="#c8a24e" stopOpacity="0" /></linearGradient></defs>
      {yl.map((y, i) => (<g key={i}><line x1={pL} y1={y.y} x2={width - pR} y2={y.y} stroke="#2a2a2a" strokeWidth="1" /><text x={pL - 8} y={y.y + 4} textAnchor="end" fill="#777" fontSize="11" fontFamily="'DM Mono', monospace">${y.val.toLocaleString()}</text></g>))}
      <path d={ap} fill="url(#af)" /><path d={lp} fill="none" stroke="#c8a24e" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map((pt, i) => (<circle key={i} cx={pt.x} cy={pt.y} r={hover === i ? 5 : i === last ? 4 : 2.5} fill={hover === i ? "#fff" : "#c8a24e"} stroke={i === last ? "#fff" : "#c8a24e"} strokeWidth={i === last ? 2.5 : 1.5} />))}
      <circle cx={pts[last].x} cy={pts[last].y} r="8" fill="none" stroke="#c8a24e" strokeWidth="1.5" opacity="0.4"><animate attributeName="r" from="6" to="14" dur="2s" repeatCount="indefinite" /><animate attributeName="opacity" from="0.5" to="0" dur="2s" repeatCount="indefinite" /></circle>
      {pts.map((pt, i) => i % li === 0 && (<text key={`l-${i}`} x={pt.x} y={height - 8} textAnchor="middle" fill="#666" fontSize="9" fontFamily="'DM Mono', monospace">{pt.label.length > 8 ? pt.label.substring(0, 8) : pt.label}</text>))}
      {hover !== null && (<g><line x1={pts[hover].x} y1={pT} x2={pts[hover].x} y2={pT + ch} stroke="#c8a24e" strokeWidth="1" strokeDasharray="4 3" opacity="0.5" />
        <rect x={Math.min(pts[hover].x - 55, width - 115)} y={pts[hover].y - 40} width="110" height="32" rx="4" fill="#1a1a1a" stroke="#c8a24e" strokeWidth="1" />
        <text x={Math.min(pts[hover].x, width - 60)} y={pts[hover].y - 26} textAnchor="middle" fill="#c8a24e" fontSize="11" fontWeight="600" fontFamily="'DM Mono', monospace">${pts[hover].price.toLocaleString()}</text>
        <text x={Math.min(pts[hover].x, width - 60)} y={pts[hover].y - 14} textAnchor="middle" fill="#777" fontSize="9" fontFamily="'DM Mono', monospace">{data[hover].date}</text></g>)}
    </svg>
  );
}

// ===================== UI COMPONENTS =====================
function FactorCard({ factor, expanded, onToggle }: { factor: Factor; expanded: boolean; onToggle: () => void }) {
  const ic = factor.impact === "bullish" ? "#4caf50" : factor.impact === "bearish" ? "#e05252" : "#999";
  const ta = factor.trend === "up" ? "↑" : factor.trend === "down" ? "↓" : "→";
  return (
    <div onClick={onToggle} style={{ background: expanded ? "#1a1a1a" : "#111", border: `1px solid ${expanded ? "#c8a24e33" : "#222"}`, borderRadius: "10px", padding: "16px", cursor: "pointer", transition: "all 0.25s ease" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "20px" }}>{factor.icon}</span>
          <div>
            <div style={{ fontWeight: 600, fontSize: "14px", color: "#e0d6c2", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              {factor.name}
              {factor.live && <span style={{ fontSize: "8px", background: "#4caf5020", color: "#4caf50", padding: "1px 5px", borderRadius: "3px", fontFamily: "'DM Mono', monospace", fontWeight: 700 }}>LIVE</span>}
              {factor.manualOverride && <span style={{ fontSize: "8px", background: "#c8a24e20", color: "#c8a24e", padding: "1px 5px", borderRadius: "3px", fontFamily: "'DM Mono', monospace", fontWeight: 700 }}>EDITED</span>}
            </div>
            <div style={{ fontSize: "12px", color: "#777", marginTop: "2px" }}>
              <span style={{ color: ic, fontWeight: 600 }}>{factor.impact.toUpperCase()}</span>
              <span style={{ margin: "0 6px", color: "#444" }}>|</span><span>{ta} {factor.value}</span>
            </div>
          </div>
        </div>
        <span style={{ color: "#555", fontSize: "18px", transition: "transform 0.2s", transform: expanded ? "rotate(180deg)" : "rotate(0)" }}>▾</span>
      </div>
      {expanded && <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid #222", fontSize: "13px", lineHeight: "1.6", color: "#999" }}>{factor.detail}</div>}
    </div>
  );
}

function SentimentBadge({ sentiment }: { sentiment: string }) {
  const c = ({ bullish: { bg: "#4caf5018", color: "#4caf50", label: "BULLISH" }, bearish: { bg: "#e0525218", color: "#e05252", label: "BEARISH" }, neutral: { bg: "#99999918", color: "#999", label: "NEUTRAL" } } as any)[sentiment] || { bg: "#99999918", color: "#999", label: "NEUTRAL" };
  return <span style={{ background: c.bg, color: c.color, fontSize: "9px", fontWeight: 700, letterSpacing: "0.5px", padding: "3px 8px", borderRadius: "4px", fontFamily: "'DM Mono', monospace" }}>{c.label}</span>;
}

function StatPill({ label, value, sub, positive }: { label: string; value: string; sub?: number; positive?: boolean }) {
  return (
    <div style={{ flex: "1 1 140px", minWidth: "130px", background: "#111", borderRadius: "10px", padding: "14px 16px", border: "1px solid #1a1a1a" }}>
      <div style={{ fontSize: "11px", color: "#666", fontFamily: "'DM Mono', monospace", letterSpacing: "0.5px", textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: "22px", fontWeight: 700, color: "#e0d6c2", marginTop: "4px", fontFamily: "'DM Mono', monospace" }}>{value}</div>
      {sub !== undefined && <div style={{ fontSize: "12px", color: positive ? "#4caf50" : "#e05252", marginTop: "2px", fontFamily: "'DM Mono', monospace" }}>{positive ? "+" : ""}{sub}%</div>}
    </div>
  );
}

// ===================== MAIN APP =====================
export default function GoldPriceTracker() {
  const { data: gd, priceHistory, loading: pl, error: pe, refetch: rp } = useGoldPrice();
  const { factors, loading: fl, refetch: rf, updateManualFactor, clearManualOverride } = useFactors();
  const { news, loading: nl, error: ne, refetch: rn } = useNews();
  const [ef, setEf] = useState<number | null>(null);
  const [tab, setTab] = useState("factors");
  const [tr, setTr] = useState("YTD");
  const [admin, setAdmin] = useState(false);
  const isUp = gd.change >= 0;
  const fh = filterByTimeRange(priceHistory, tr);
  const lc = factors.filter((f) => f.live).length;
  const ec = factors.filter((f) => f.manualOverride).length;
  const liveNewsCount = news.filter((n) => n.live).length;

  const refreshAll = () => { rp(); rf(); rn(); };

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", color: "#e0d6c2", fontFamily: "'Libre Franklin', 'Helvetica Neue', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@300;400;500;600;700;800&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
      {admin && <AdminPanel factors={factors} onUpdate={updateManualFactor} onClear={clearManualOverride} onClose={() => setAdmin(false)} />}

      {/* Header */}
      <div style={{ padding: "24px 28px 0", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "linear-gradient(135deg, #c8a24e, #8b6914)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: 700, color: "#fff" }}>Au</div>
          <div>
            <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700, letterSpacing: "-0.5px" }}>Gold Tracker</h1>
            <div style={{ fontSize: "11px", color: pl ? "#c8a24e" : pe ? "#e05252" : "#555", fontFamily: "'DM Mono', monospace" }}>
              {pl ? "⏳ Loading..." : pe ? `⚠ ${pe} — fallback` : gd.lastUpdated}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={() => setAdmin(true)} style={{ padding: "6px 12px", fontSize: "11px", fontWeight: 600, fontFamily: "'DM Mono', monospace", background: "#ffffff08", color: "#777", border: "1px solid #333", borderRadius: "6px", cursor: "pointer" }}>⚙ Admin</button>
          <button onClick={refreshAll} style={{ padding: "6px 12px", fontSize: "11px", fontWeight: 600, fontFamily: "'DM Mono', monospace", background: "#c8a24e15", color: "#c8a24e", border: "1px solid #c8a24e33", borderRadius: "6px", cursor: "pointer" }}>↻ Refresh</button>
          {["1W", "1M", "3M", "YTD"].map((t) => (
            <button key={t} onClick={() => setTr(t)} style={{ padding: "6px 14px", fontSize: "11px", fontWeight: 600, fontFamily: "'DM Mono', monospace", background: tr === t ? "#c8a24e20" : "transparent", color: tr === t ? "#c8a24e" : "#666", border: `1px solid ${tr === t ? "#c8a24e44" : "#222"}`, borderRadius: "6px", cursor: "pointer", transition: "all 0.2s" }}>{t}</button>
          ))}
        </div>
      </div>

      {/* Price */}
      <div style={{ padding: "20px 28px" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "14px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "44px", fontWeight: 800, fontFamily: "'DM Mono', monospace", letterSpacing: "-2px", color: pl ? "#666" : "#f0e6cc", transition: "color 0.3s" }}>${gd.currentPrice.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
          <span style={{ fontSize: "11px", color: "#666", fontFamily: "'DM Mono', monospace" }}>USD/oz</span>
          <span style={{ fontSize: "15px", fontWeight: 600, fontFamily: "'DM Mono', monospace", color: isUp ? "#4caf50" : "#e05252", background: isUp ? "#4caf5012" : "#e0525212", padding: "4px 12px", borderRadius: "6px" }}>{isUp ? "+" : ""}{gd.change.toFixed(2)} ({gd.changePercent.toFixed(2)}%)</span>
          {!pl && !pe && <span style={{ fontSize: "10px", color: "#4caf50", fontFamily: "'DM Mono', monospace", display: "flex", alignItems: "center", gap: "4px" }}><span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#4caf50", display: "inline-block" }} />LIVE</span>}
        </div>
        <div style={{ display: "flex", gap: "10px", marginTop: "18px", flexWrap: "wrap" }}>
          <StatPill label="Day High" value={`$${gd.dayHigh.toLocaleString()}`} />
          <StatPill label="Day Low" value={`$${gd.dayLow.toLocaleString()}`} />
          <StatPill label="1 Month" value="-5.77%" sub={-5.77} positive={false} />
          <StatPill label="1 Year" value="+46.86%" sub={46.86} positive={true} />
        </div>
      </div>

      {/* Chart */}
      <div style={{ padding: "0 28px 20px" }}>
        <div style={{ background: "#0f0f0f", borderRadius: "12px", border: "1px solid #1a1a1a", padding: "20px", overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <span style={{ fontSize: "12px", color: "#666", fontFamily: "'DM Mono', monospace" }}>XAU/USD · {fh.length} points</span>
            {!pl && !pe && <span style={{ fontSize: "10px", color: "#4caf50", fontFamily: "'DM Mono', monospace" }}>● Auto-updates every 5 min</span>}
          </div>
          <PriceChart data={fh} />
        </div>
      </div>

      {/* Sparklines */}
      <div style={{ padding: "0 28px 24px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
        {[{ label: "Gold YTD", data: priceHistory.slice(-12) }, { label: "Silver", data: [{ price: 28 }, { price: 29.5 }, { price: 31 }, { price: 30.2 }, { price: 32 }, { price: 33.5 }, { price: 34 }] }, { label: "DXY (Inv.)", data: [{ price: 106 }, { price: 105 }, { price: 104 }, { price: 103.5 }, { price: 102 }, { price: 101.5 }, { price: 100.8 }] }].map((item) => (
          <div key={item.label} style={{ flex: "1 1 160px", background: "#111", borderRadius: "10px", padding: "12px 14px", border: "1px solid #1a1a1a" }}>
            <div style={{ fontSize: "10px", color: "#666", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>{item.label}</div>
            <MiniChart data={item.data} width={160} height={36} />
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ padding: "0 28px 12px", display: "flex", gap: "4px", borderBottom: "1px solid #1a1a1a" }}>
        {[
          { key: "factors", label: `Price Factors${lc > 0 ? ` (${lc} live${ec > 0 ? `, ${ec} edited` : ""})` : ""}` },
          { key: "news", label: `Latest News${liveNewsCount > 0 ? " (LIVE)" : ""}` },
          { key: "outlook", label: "Outlook" },
        ].map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{ padding: "10px 18px", fontSize: "13px", fontWeight: 600, background: "transparent", color: tab === t.key ? "#c8a24e" : "#666", border: "none", borderBottom: tab === t.key ? "2px solid #c8a24e" : "2px solid transparent", cursor: "pointer", transition: "all 0.2s", fontFamily: "'Libre Franklin', sans-serif" }}>{t.label}</button>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: "20px 28px 40px" }}>
        {tab === "factors" && (
          <div>
            {fl && <div style={{ fontSize: "12px", color: "#c8a24e", fontFamily: "'DM Mono', monospace", marginBottom: "12px" }}>⏳ Fetching live data...</div>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "10px" }}>
              {factors.map((f, i) => <FactorCard key={i} factor={f} expanded={ef === i} onToggle={() => setEf(ef === i ? null : i)} />)}
            </div>
          </div>
        )}

        {tab === "news" && (
          <div>
            {nl && <div style={{ fontSize: "12px", color: "#c8a24e", fontFamily: "'DM Mono', monospace", marginBottom: "12px" }}>⏳ Fetching latest gold news...</div>}
            {ne && <div style={{ fontSize: "12px", color: "#e05252", fontFamily: "'DM Mono', monospace", marginBottom: "12px" }}>⚠ {ne} — showing cached news</div>}
            {!nl && liveNewsCount > 0 && <div style={{ fontSize: "11px", color: "#4caf50", fontFamily: "'DM Mono', monospace", marginBottom: "12px" }}>● {liveNewsCount} live articles · Auto-updates every 15 min · Sentiment analyzed by keyword matching</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {news.map((n, i) => (
                <div key={i} onClick={() => n.url && window.open(n.url, "_blank")} style={{ background: "#111", borderRadius: "10px", padding: "16px", border: "1px solid #1a1a1a", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", cursor: n.url ? "pointer" : "default", transition: "border-color 0.2s" }}
                  onMouseEnter={(e) => { if (n.url) (e.currentTarget.style.borderColor = "#c8a24e33"); }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#1a1a1a"; }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "14px", fontWeight: 500, color: "#e0d6c2", lineHeight: 1.45 }}>{n.headline}</div>
                    <div style={{ fontSize: "11px", color: "#555", marginTop: "6px", fontFamily: "'DM Mono', monospace", display: "flex", alignItems: "center", gap: "6px" }}>
                      {n.source} · {n.time}
                      {n.live && <span style={{ fontSize: "8px", background: "#4caf5020", color: "#4caf50", padding: "1px 5px", borderRadius: "3px" }}>LIVE</span>}
                      {n.url && <span style={{ color: "#c8a24e" }}>↗</span>}
                    </div>
                  </div>
                  <SentimentBadge sentiment={n.sentiment} />
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "outlook" && (
          <div style={{ maxWidth: "680px" }}>
            <div style={{ background: "#111", borderRadius: "12px", border: "1px solid #1a1a1a", padding: "24px" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: "16px", fontWeight: 700, color: "#c8a24e" }}>Market Outlook — April 2026</h3>
              <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#999", margin: "0 0 16px" }}>Gold remains in a structural bull market supported by record central bank buying, elevated inflation, and extreme geopolitical uncertainty surrounding the US-Iran conflict and Strait of Hormuz disruptions.</p>
              <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#999", margin: "0 0 16px" }}>Short-term headwinds include the possibility that the Fed may tighten policy in response to energy-driven inflation, and profit-taking after the rally to near $5,000 levels.</p>
              <div style={{ display: "flex", gap: "10px", marginTop: "20px", flexWrap: "wrap" }}>
                {[{ label: "Analyst Range", value: "$4,500 – $5,400" }, { label: "Risk Level", value: "High Volatility" }, { label: "Consensus", value: "Bullish Long-Term" }].map((item) => (
                  <div key={item.label} style={{ flex: "1 1 140px", background: "#0a0a0a", borderRadius: "8px", padding: "14px", border: "1px solid #1a1a1a" }}>
                    <div style={{ fontSize: "10px", color: "#555", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.5px" }}>{item.label}</div>
                    <div style={{ fontSize: "15px", fontWeight: 600, color: "#e0d6c2", marginTop: "4px" }}>{item.value}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ marginTop: "16px", background: "#111", borderRadius: "12px", border: "1px solid #1a1a1a", padding: "24px" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "16px", fontWeight: 700, color: "#c8a24e" }}>Key Risks to Watch</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {["Strait of Hormuz blockade escalation or resolution", "Fed policy pivot — surprise rate hike would pressure gold", "US-Iran diplomatic outcome", "Dollar strength recovery on safe-haven flows", "China demand trends and PBOC buying pace"].map((r, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "13px", color: "#999", lineHeight: 1.5 }}><span style={{ color: "#c8a24e", fontSize: "14px", marginTop: "1px" }}>◆</span>{r}</div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}