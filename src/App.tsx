import { useState, useEffect, useRef } from 'react';

const GOLD_DATA = {
  currentPrice: 4717.89,
  previousClose: 4751.42,
  dayHigh: 4780.0,
  dayLow: 4695.5,
  weekChange: -1.32,
  monthChange: -5.77,
  yearChange: 46.86,
  ytdChange: 21.4,
  lastUpdated: 'Apr 13, 2026 · 10:38 AM EST',
};

const PRICE_HISTORY = [
  { date: 'Jan', price: 3880 },
  { date: 'Feb', price: 4120 },
  { date: 'Mar', price: 4450 },
  { date: 'Apr 1', price: 4580 },
  { date: 'Apr 4', price: 4620 },
  { date: 'Apr 7', price: 4656 },
  { date: 'Apr 8', price: 4802 },
  { date: 'Apr 9', price: 4743 },
  { date: 'Apr 10', price: 4771 },
  { date: 'Apr 11', price: 4763 },
  { date: 'Apr 12', price: 4748 },
  { date: 'Apr 13', price: 4718 },
];

const FACTORS = [
  {
    name: 'US Inflation (CPI)',
    value: '3.3%',
    trend: 'up',
    impact: 'bullish',
    detail:
      'March CPI surged to 3.3% YoY — highest since May 2024. Monthly CPI jumped 0.9%, steepest since mid-2022. Energy costs from Middle East conflict are the primary driver.',
    icon: '📈',
  },
  {
    name: 'Fed Rate Expectations',
    value: '30% cut prob.',
    trend: 'down',
    impact: 'mixed',
    detail:
      'Markets now price a 30% chance of a 25bp rate cut by December. Elevated inflation may force the Fed to delay cuts or tighten further, creating headwinds for gold.',
    icon: '🏦',
  },
  {
    name: 'US Dollar Index (DXY)',
    value: 'Weakening',
    trend: 'down',
    impact: 'bullish',
    detail:
      'The dollar has softened amid ceasefire hopes and weaker economic data. A weaker dollar typically supports gold as it becomes cheaper for foreign buyers.',
    icon: '💵',
  },
  {
    name: 'Geopolitical Risk',
    value: 'Extreme',
    trend: 'up',
    impact: 'bullish',
    detail:
      'US plans to blockade Strait of Hormuz after failed Iran talks. Israeli strikes on Lebanon continue. Fragile ceasefire showing signs of strain, sustaining safe-haven demand.',
    icon: '🌍',
  },
  {
    name: 'Central Bank Buying',
    value: 'Record High',
    trend: 'up',
    impact: 'bullish',
    detail:
      'Central banks continue record-level gold purchases in 2026, diversifying reserves away from the US dollar amid geopolitical uncertainty and sanctions risk.',
    icon: '🏛️',
  },
  {
    name: 'Oil Prices',
    value: 'Surging',
    trend: 'up',
    impact: 'mixed',
    detail:
      'Strait of Hormuz disruptions have driven energy prices sharply higher. Oil spike raises inflation expectations — bullish for gold as a hedge, but hawkish for the Fed.',
    icon: '🛢️',
  },
  {
    name: 'Real Yields',
    value: 'Declining',
    trend: 'down',
    impact: 'bullish',
    detail:
      'With inflation accelerating faster than nominal yields, real (inflation-adjusted) yields are falling — reducing the opportunity cost of holding non-yielding gold.',
    icon: '📉',
  },
  {
    name: 'Physical Demand',
    value: 'Moderate',
    trend: 'neutral',
    impact: 'neutral',
    detail:
      'India demand ticking up ahead of festivals. China retail demand has softened with premiums narrowing. Mine production remains flat at 1-2% growth, constraining supply.',
    icon: '💎',
  },
];

const NEWS = [
  {
    time: '2h ago',
    headline:
      'Gold drops toward $4,700 as US announces Strait of Hormuz blockade',
    source: 'Trading Economics',
    sentiment: 'bearish',
  },
  {
    time: '3d ago',
    headline:
      'US CPI surges to 3.3% — highest since May 2024 on energy cost spike',
    source: 'Market Watch',
    sentiment: 'bullish',
  },
  {
    time: '4d ago',
    headline: 'Gold edges up to $4,780 on weaker dollar, rate cut hopes',
    source: 'Reuters',
    sentiment: 'bullish',
  },
  {
    time: '5d ago',
    headline:
      'US-Iran ceasefire eases oil prices temporarily, gold steadies above $4,700',
    source: 'Bloomberg',
    sentiment: 'neutral',
  },
  {
    time: '6d ago',
    headline: 'VP Vance heads to Islamabad for diplomatic talks with Iran',
    source: 'AP News',
    sentiment: 'neutral',
  },
  {
    time: '1w ago',
    headline: 'Central banks sustain record gold purchases in Q1 2026',
    source: 'World Gold Council',
    sentiment: 'bullish',
  },
];

// --- Sparkline mini chart ---
function MiniChart({ data, width = 180, height = 48 }) {
  const prices = data.map((d) => d.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const points = prices
    .map((p, i) => {
      const x = (i / (prices.length - 1)) * width;
      const y = height - ((p - min) / range) * (height - 8) - 4;
      return `${x},${y}`;
    })
    .join(' ');
  const areaPoints = `0,${height} ${points} ${width},${height}`;
  const isUp = prices[prices.length - 1] >= prices[0];

  return (
    <svg width={width} height={height} style={{ display: 'block' }}>
      <defs>
        <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop
            offset="0%"
            stopColor={isUp ? '#c8a24e' : '#b44040'}
            stopOpacity="0.25"
          />
          <stop
            offset="100%"
            stopColor={isUp ? '#c8a24e' : '#b44040'}
            stopOpacity="0"
          />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill="url(#chartGrad)" />
      <polyline
        points={points}
        fill="none"
        stroke={isUp ? '#c8a24e' : '#b44040'}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// --- Full Price Chart ---
function PriceChart({ data, width = 700, height = 260 }) {
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);
  const prices = data.map((d) => d.price);
  const min = Math.min(...prices) - 60;
  const max = Math.max(...prices) + 60;
  const range = max - min;
  const padL = 60;
  const padR = 20;
  const padT = 20;
  const padB = 36;
  const cw = width - padL - padR;
  const ch = height - padT - padB;

  const pts = prices.map((p, i) => ({
    x: padL + (i / (prices.length - 1)) * cw,
    y: padT + ch - ((p - min) / range) * ch,
    price: p,
    label: data[i].date,
  }));

  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`)
    .join(' ');
  const areaPath = `${linePath} L${pts[pts.length - 1].x},${padT + ch} L${
    pts[0].x
  },${padT + ch} Z`;

  const yTicks = 5;
  const yLines = Array.from({ length: yTicks }, (_, i) => {
    const val = min + (range / (yTicks - 1)) * i;
    const y = padT + ch - ((val - min) / range) * ch;
    return { val: Math.round(val), y };
  });

  const handleMouseMove = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    let closest = 0;
    let closestDist = Infinity;
    pts.forEach((p, i) => {
      const d = Math.abs(p.x - mx);
      if (d < closestDist) {
        closestDist = d;
        closest = i;
      }
    });
    setHover(closest);
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c8a24e" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#c8a24e" stopOpacity="0" />
        </linearGradient>
      </defs>
      {yLines.map((yl, i) => (
        <g key={i}>
          <line
            x1={padL}
            y1={yl.y}
            x2={width - padR}
            y2={yl.y}
            stroke="#2a2a2a"
            strokeWidth="1"
          />
          <text
            x={padL - 8}
            y={yl.y + 4}
            textAnchor="end"
            fill="#777"
            fontSize="11"
            fontFamily="'DM Mono', monospace"
          >
            ${yl.val.toLocaleString()}
          </text>
        </g>
      ))}
      <path d={areaPath} fill="url(#areaFill)" />
      <path
        d={linePath}
        fill="none"
        stroke="#c8a24e"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {pts.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={hover === i ? 5 : 3}
          fill={hover === i ? '#fff' : '#c8a24e'}
          stroke="#c8a24e"
          strokeWidth="2"
        />
      ))}
      {pts.map(
        (p, i) =>
          i % 2 === 0 && (
            <text
              key={i}
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              fill="#666"
              fontSize="10"
              fontFamily="'DM Mono', monospace"
            >
              {p.label}
            </text>
          )
      )}
      {hover !== null && (
        <g>
          <line
            x1={pts[hover].x}
            y1={padT}
            x2={pts[hover].x}
            y2={padT + ch}
            stroke="#c8a24e"
            strokeWidth="1"
            strokeDasharray="4 3"
            opacity="0.5"
          />
          <rect
            x={pts[hover].x - 48}
            y={pts[hover].y - 28}
            width="96"
            height="22"
            rx="4"
            fill="#1a1a1a"
            stroke="#c8a24e"
            strokeWidth="1"
          />
          <text
            x={pts[hover].x}
            y={pts[hover].y - 13}
            textAnchor="middle"
            fill="#c8a24e"
            fontSize="12"
            fontWeight="600"
            fontFamily="'DM Mono', monospace"
          >
            ${pts[hover].price.toLocaleString()}
          </text>
        </g>
      )}
    </svg>
  );
}

// --- Factor Card ---
function FactorCard({ factor, expanded, onToggle }) {
  const impactColor =
    factor.impact === 'bullish'
      ? '#4caf50'
      : factor.impact === 'bearish'
      ? '#e05252'
      : '#999';
  const trendArrow =
    factor.trend === 'up' ? '↑' : factor.trend === 'down' ? '↓' : '→';

  return (
    <div
      onClick={onToggle}
      style={{
        background: expanded ? '#1a1a1a' : '#111',
        border: `1px solid ${expanded ? '#c8a24e33' : '#222'}`,
        borderRadius: '10px',
        padding: '16px',
        cursor: 'pointer',
        transition: 'all 0.25s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '20px' }}>{factor.icon}</span>
          <div>
            <div
              style={{ fontWeight: 600, fontSize: '14px', color: '#e0d6c2' }}
            >
              {factor.name}
            </div>
            <div style={{ fontSize: '12px', color: '#777', marginTop: '2px' }}>
              <span style={{ color: impactColor, fontWeight: 600 }}>
                {factor.impact.toUpperCase()}
              </span>
              <span style={{ margin: '0 6px', color: '#444' }}>|</span>
              <span>
                {trendArrow} {factor.value}
              </span>
            </div>
          </div>
        </div>
        <span
          style={{
            color: '#555',
            fontSize: '18px',
            transition: 'transform 0.2s',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0)',
          }}
        >
          ▾
        </span>
      </div>
      {expanded && (
        <div
          style={{
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid #222',
            fontSize: '13px',
            lineHeight: '1.6',
            color: '#999',
          }}
        >
          {factor.detail}
        </div>
      )}
    </div>
  );
}

// --- Sentiment Badge ---
function SentimentBadge({ sentiment }) {
  const colors = {
    bullish: { bg: '#4caf5018', color: '#4caf50', label: 'BULLISH' },
    bearish: { bg: '#e0525218', color: '#e05252', label: 'BEARISH' },
    neutral: { bg: '#99999918', color: '#999', label: 'NEUTRAL' },
  };
  const c = colors[sentiment];
  return (
    <span
      style={{
        background: c.bg,
        color: c.color,
        fontSize: '9px',
        fontWeight: 700,
        letterSpacing: '0.5px',
        padding: '3px 8px',
        borderRadius: '4px',
        fontFamily: "'DM Mono', monospace",
      }}
    >
      {c.label}
    </span>
  );
}

// --- Stat Pill ---
function StatPill({ label, value, sub, positive }) {
  return (
    <div
      style={{
        flex: '1 1 140px',
        minWidth: '130px',
        background: '#111',
        borderRadius: '10px',
        padding: '14px 16px',
        border: '1px solid #1a1a1a',
      }}
    >
      <div
        style={{
          fontSize: '11px',
          color: '#666',
          fontFamily: "'DM Mono', monospace",
          letterSpacing: '0.5px',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: '22px',
          fontWeight: 700,
          color: '#e0d6c2',
          marginTop: '4px',
          fontFamily: "'DM Mono', monospace",
        }}
      >
        {value}
      </div>
      {sub !== undefined && (
        <div
          style={{
            fontSize: '12px',
            color: positive ? '#4caf50' : '#e05252',
            marginTop: '2px',
            fontFamily: "'DM Mono', monospace",
          }}
        >
          {positive ? '+' : ''}
          {sub}%
        </div>
      )}
    </div>
  );
}

// --- Main App ---
export default function GoldPriceTracker() {
  const [expandedFactor, setExpandedFactor] = useState(null);
  const [activeTab, setActiveTab] = useState('factors');
  const [timeRange, setTimeRange] = useState('YTD');
  const change = GOLD_DATA.currentPrice - GOLD_DATA.previousClose;
  const changePct = (change / GOLD_DATA.previousClose) * 100;
  const isUp = change >= 0;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0a0a0a',
        color: '#e0d6c2',
        fontFamily: "'Libre Franklin', 'Helvetica Neue', sans-serif",
        padding: '0',
      }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@300;400;500;600;700;800&family=DM+Mono:wght@400;500&display=swap"
        rel="stylesheet"
      />

      {/* Header */}
      <div
        style={{
          padding: '24px 28px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #c8a24e, #8b6914)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
            }}
          >
            Au
          </div>
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: '20px',
                fontWeight: 700,
                letterSpacing: '-0.5px',
              }}
            >
              Gold Tracker
            </h1>
            <div
              style={{
                fontSize: '11px',
                color: '#555',
                fontFamily: "'DM Mono', monospace",
              }}
            >
              {GOLD_DATA.lastUpdated}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {['1W', '1M', 'YTD'].map((t) => (
            <button
              key={t}
              onClick={() => setTimeRange(t)}
              style={{
                padding: '6px 14px',
                fontSize: '11px',
                fontWeight: 600,
                fontFamily: "'DM Mono', monospace",
                background: timeRange === t ? '#c8a24e20' : 'transparent',
                color: timeRange === t ? '#c8a24e' : '#666',
                border: `1px solid ${timeRange === t ? '#c8a24e44' : '#222'}`,
                borderRadius: '6px',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Price Hero */}
      <div style={{ padding: '20px 28px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: '14px',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: '44px',
              fontWeight: 800,
              fontFamily: "'DM Mono', monospace",
              letterSpacing: '-2px',
              color: '#f0e6cc',
            }}
          >
            $
            {GOLD_DATA.currentPrice.toLocaleString('en-US', {
              minimumFractionDigits: 2,
            })}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: '#666',
              fontFamily: "'DM Mono', monospace",
            }}
          >
            USD/oz
          </span>
          <span
            style={{
              fontSize: '15px',
              fontWeight: 600,
              fontFamily: "'DM Mono', monospace",
              color: isUp ? '#4caf50' : '#e05252',
              background: isUp ? '#4caf5012' : '#e0525212',
              padding: '4px 12px',
              borderRadius: '6px',
            }}
          >
            {isUp ? '+' : ''}
            {change.toFixed(2)} ({changePct.toFixed(2)}%)
          </span>
        </div>

        {/* Mini stats */}
        <div
          style={{
            display: 'flex',
            gap: '10px',
            marginTop: '18px',
            flexWrap: 'wrap',
          }}
        >
          <StatPill
            label="Day High"
            value={`$${GOLD_DATA.dayHigh.toLocaleString()}`}
          />
          <StatPill
            label="Day Low"
            value={`$${GOLD_DATA.dayLow.toLocaleString()}`}
          />
          <StatPill
            label="1 Month"
            value={`${GOLD_DATA.monthChange}%`}
            sub={GOLD_DATA.monthChange}
            positive={GOLD_DATA.monthChange > 0}
          />
          <StatPill
            label="1 Year"
            value={`+${GOLD_DATA.yearChange}%`}
            sub={GOLD_DATA.yearChange}
            positive={GOLD_DATA.yearChange > 0}
          />
        </div>
      </div>

      {/* Chart */}
      <div style={{ padding: '0 28px 20px' }}>
        <div
          style={{
            background: '#0f0f0f',
            borderRadius: '12px',
            border: '1px solid #1a1a1a',
            padding: '20px',
            overflow: 'hidden',
          }}
        >
          <PriceChart data={PRICE_HISTORY} />
        </div>
      </div>

      {/* Sparkline Row */}
      <div
        style={{
          padding: '0 28px 24px',
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        {[
          { label: 'Gold YTD', data: PRICE_HISTORY },
          {
            label: 'Silver',
            data: [
              { price: 28 },
              { price: 29.5 },
              { price: 31 },
              { price: 30.2 },
              { price: 32 },
              { price: 33.5 },
              { price: 34 },
            ],
          },
          {
            label: 'DXY (Inv.)',
            data: [
              { price: 106 },
              { price: 105 },
              { price: 104 },
              { price: 103.5 },
              { price: 102 },
              { price: 101.5 },
              { price: 100.8 },
            ],
          },
        ].map((item) => (
          <div
            key={item.label}
            style={{
              flex: '1 1 160px',
              background: '#111',
              borderRadius: '10px',
              padding: '12px 14px',
              border: '1px solid #1a1a1a',
            }}
          >
            <div
              style={{
                fontSize: '10px',
                color: '#666',
                fontFamily: "'DM Mono', monospace",
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                marginBottom: '6px',
              }}
            >
              {item.label}
            </div>
            <MiniChart data={item.data} width={160} height={36} />
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div
        style={{
          padding: '0 28px 12px',
          display: 'flex',
          gap: '4px',
          borderBottom: '1px solid #1a1a1a',
        }}
      >
        {[
          { key: 'factors', label: 'Price Factors' },
          { key: 'news', label: 'Latest News' },
          { key: 'outlook', label: 'Outlook' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              padding: '10px 18px',
              fontSize: '13px',
              fontWeight: 600,
              background: 'transparent',
              color: activeTab === tab.key ? '#c8a24e' : '#666',
              border: 'none',
              borderBottom:
                activeTab === tab.key
                  ? '2px solid #c8a24e'
                  : '2px solid transparent',
              cursor: 'pointer',
              transition: 'all 0.2s',
              fontFamily: "'Libre Franklin', sans-serif",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={{ padding: '20px 28px 40px' }}>
        {activeTab === 'factors' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
              gap: '10px',
            }}
          >
            {FACTORS.map((f, i) => (
              <FactorCard
                key={i}
                factor={f}
                expanded={expandedFactor === i}
                onToggle={() =>
                  setExpandedFactor(expandedFactor === i ? null : i)
                }
              />
            ))}
          </div>
        )}

        {activeTab === 'news' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {NEWS.map((n, i) => (
              <div
                key={i}
                style={{
                  background: '#111',
                  borderRadius: '10px',
                  padding: '16px',
                  border: '1px solid #1a1a1a',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: '14px',
                      fontWeight: 500,
                      color: '#e0d6c2',
                      lineHeight: 1.45,
                    }}
                  >
                    {n.headline}
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      color: '#555',
                      marginTop: '6px',
                      fontFamily: "'DM Mono', monospace",
                    }}
                  >
                    {n.source} · {n.time}
                  </div>
                </div>
                <SentimentBadge sentiment={n.sentiment} />
              </div>
            ))}
          </div>
        )}

        {activeTab === 'outlook' && (
          <div style={{ maxWidth: '680px' }}>
            <div
              style={{
                background: '#111',
                borderRadius: '12px',
                border: '1px solid #1a1a1a',
                padding: '24px',
              }}
            >
              <h3
                style={{
                  margin: '0 0 14px',
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#c8a24e',
                }}
              >
                Market Outlook — April 2026
              </h3>
              <p
                style={{
                  fontSize: '14px',
                  lineHeight: 1.7,
                  color: '#999',
                  margin: '0 0 16px',
                }}
              >
                Gold remains in a structural bull market supported by record
                central bank buying, elevated inflation, and extreme
                geopolitical uncertainty surrounding the US-Iran conflict and
                Strait of Hormuz disruptions. The metal has gained roughly 47%
                over the past year.
              </p>
              <p
                style={{
                  fontSize: '14px',
                  lineHeight: 1.7,
                  color: '#999',
                  margin: '0 0 16px',
                }}
              >
                Short-term headwinds include the possibility that the Fed may
                need to tighten policy in response to energy-driven inflation,
                and profit-taking after the recent rally to near $5,000 levels.
                The blockade announcement has introduced fresh volatility.
              </p>
              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  marginTop: '20px',
                  flexWrap: 'wrap',
                }}
              >
                {[
                  { label: 'Analyst Range', value: '$4,500 – $5,400' },
                  { label: 'Risk Level', value: 'High Volatility' },
                  { label: 'Consensus', value: 'Bullish Long-Term' },
                ].map((item) => (
                  <div
                    key={item.label}
                    style={{
                      flex: '1 1 140px',
                      background: '#0a0a0a',
                      borderRadius: '8px',
                      padding: '14px',
                      border: '1px solid #1a1a1a',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '10px',
                        color: '#555',
                        fontFamily: "'DM Mono', monospace",
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                      }}
                    >
                      {item.label}
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 600,
                        color: '#e0d6c2',
                        marginTop: '4px',
                      }}
                    >
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                marginTop: '16px',
                background: '#111',
                borderRadius: '12px',
                border: '1px solid #1a1a1a',
                padding: '24px',
              }}
            >
              <h3
                style={{
                  margin: '0 0 12px',
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#c8a24e',
                }}
              >
                Key Risks to Watch
              </h3>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                {[
                  'Strait of Hormuz blockade escalation or resolution',
                  'Fed policy pivot — any surprise rate hike would pressure gold',
                  'US-Iran diplomatic outcome in Islamabad',
                  'Dollar strength recovery on safe-haven flows',
                  'China physical demand trends and PBOC buying pace',
                ].map((risk, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      fontSize: '13px',
                      color: '#999',
                      lineHeight: 1.5,
                    }}
                  >
                    <span
                      style={{
                        color: '#c8a24e',
                        fontSize: '14px',
                        marginTop: '1px',
                      }}
                    >
                      ◆
                    </span>
                    {risk}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
