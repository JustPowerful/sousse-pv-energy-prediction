"use client";

import { FormEvent, PointerEvent, useCallback, useEffect, useMemo, useState } from "react";

type ForecastPoint = { time: string; P_pred: number };
type ForecastResponse = {
  location: { latitude: number; longitude: number };
  unit: string;
  forecast: ForecastPoint[];
};
type HealthResponse = { status: string; model: string; features: string[] };
type View = "forecast" | "prediction";

const initialValues = {
  direct: "420",
  diffuse: "90",
  reflected: "15",
  elevation: "48",
  temperature: "25",
  wind: "3",
  when: "",
};

function Icon({ name, size = 19 }: { name: "sun" | "chart" | "bolt" | "pin" | "refresh" | "arrow" | "clock"; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const paths = {
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 6-7" /></>,
    bolt: <path d="m13 2-3 8h7l-6 12 2-9H6l7-11Z" />,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    refresh: <><path d="M20 7v5h-5" /><path d="M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function formatPower(value: number) {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(value);
}

function formatHour(value: string) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(value));
}

function formatDay(value: string) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(value));
}

function ForecastChart({ points }: { points: ForecastPoint[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((point) => point.P_pred));
  const width = 860;
  const height = 250;
  const left = 54;
  const right = 14;
  const top = 12;
  const bottom = 35;
  const innerWidth = width - left - right;
  const innerHeight = height - top - bottom;
  const coords = points.map((point, index) => ({
    x: left + (points.length === 1 ? 0 : (index / (points.length - 1)) * innerWidth),
    y: top + innerHeight - (point.P_pred / max) * innerHeight,
    point,
  }));
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = `${line} L${left + innerWidth},${top + innerHeight} L${left},${top + innerHeight} Z`;
  const ticks = [0, 0.33, 0.66, 1];
  const labelStep = Math.max(1, Math.floor(points.length / 6));

  if (points.length === 0) return <div className="chart-empty">Forecast data will appear here when the API responds.</div>;

  function selectFromPointer(event: PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const relativeX = ((event.clientX - bounds.left) / bounds.width) * width;
    const index = points.length === 1
      ? 0
      : Math.max(0, Math.min(points.length - 1, Math.round(((relativeX - left) / innerWidth) * (points.length - 1))));
    setActiveIndex(index);
  }

  const active = activeIndex === null ? null : coords[activeIndex];

  return (
    <div className="chart-wrap" onPointerLeave={() => setActiveIndex(null)}>
      <div className="chart-canvas">
      <svg className="forecast-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Hourly forecast of predicted PV power in watts" onPointerMove={selectFromPointer} onFocus={() => { if (activeIndex === null) setActiveIndex(0); }} onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          setActiveIndex((current) => Math.max(0, Math.min(points.length - 1, (current ?? 0) + (event.key === "ArrowRight" ? 1 : -1))));
        }
        if (event.key === "Escape") setActiveIndex(null);
      }} tabIndex={0}>
        <defs>
          <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#4d897d" stopOpacity=".28" /><stop offset="100%" stopColor="#4d897d" stopOpacity=".015" /></linearGradient>
        </defs>
        {ticks.map((fraction) => {
          const y = top + innerHeight - fraction * innerHeight;
          return <g key={fraction}><line x1={left} x2={width - right} y1={y} y2={y} className="chart-grid" /><text x={left - 10} y={y + 4} className="chart-axis" textAnchor="end">{formatPower(max * fraction)}</text></g>;
        })}
        <path d={area} fill="url(#chart-fill)" />
        <path d={line} fill="none" stroke="#29766d" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
        {active && <g className="chart-cursor" aria-hidden="true"><line x1={active.x} x2={active.x} y1={top} y2={top + innerHeight} /><circle cx={active.x} cy={active.y} r="6" /></g>}
        <rect x={left} y={top} width={innerWidth} height={innerHeight} fill="transparent" className="chart-hit-area" aria-hidden="true" />
        {coords.filter((_, index) => index % labelStep === 0 || index === coords.length - 1).map(({ x, y, point }) => (
          <g key={point.time}><circle cx={x} cy={y} r="4" className="chart-point" /><title>{`${formatDay(point.time)} · ${formatHour(point.time)} UTC · ${formatPower(point.P_pred)} W`}</title><text x={x} y={height - 9} className="chart-axis" textAnchor="middle">{formatHour(point.time)}</text></g>
        ))}
      </svg>
      {active && <div className="chart-tooltip" style={{ left: `${(active.x / width) * 100}%`, transform: activeIndex === 0 ? "translateX(0)" : activeIndex === points.length - 1 ? "translateX(-100%)" : "translateX(-50%)" }} role="status" aria-live="polite">
        <strong>{formatDay(active.point.time)} · {formatHour(active.point.time)} UTC</strong>
        <span><b>{formatPower(active.point.P_pred)} W</b> predicted power</span>
        <span><b>{(active.point.P_pred / 1000).toFixed(2)} kWh</b> estimated energy this hour</span>
      </div>}
      </div>
      <div className="daylight-track" aria-label="Predicted generation by hour">
        <span className="daylight-label">Generation window</span>
        <div className="daylight-segments">{points.map((point) => <span key={point.time} className={point.P_pred > max * 0.025 ? "lit" : ""} title={`${formatHour(point.time)} UTC · ${formatPower(point.P_pred)} W`} />)}</div>
        <span className="daylight-note">Segments follow hourly predicted output</span>
      </div>
    </div>
  );
}

function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="error-notice" role="alert"><span>{message}</span>{onRetry && <button className="text-button" onClick={onRetry}>Try again</button>}</div>;
}

export default function Home() {
  const [view, setView] = useState<View>("forecast");
  const [days, setDays] = useState(3);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [forecastError, setForecastError] = useState("");
  const [values, setValues] = useState(initialValues);
  const [prediction, setPrediction] = useState<number | null>(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionError, setPredictionError] = useState("");

  const loadForecast = useCallback(async (horizon = days) => {
    setForecastLoading(true);
    setForecastError("");
    try {
      const [forecastResponse, healthResponse] = await Promise.all([
        fetch(`/api/forecast?forecast_days=${horizon}`, { cache: "no-store" }),
        fetch("/api/health", { cache: "no-store" }),
      ]);
      const forecastText = await forecastResponse.text();
      let forecastData: { detail?: string } & Partial<ForecastResponse>;
      try {
        forecastData = JSON.parse(forecastText) as { detail?: string } & Partial<ForecastResponse>;
      } catch {
        throw new Error("Could not read the API response. Check that the FastAPI service is running at SOLAR_API_URL.");
      }
      if (!forecastResponse.ok) throw new Error(forecastData.detail || "The forecast service could not return data.");
      setForecast(forecastData as ForecastResponse);
      if (healthResponse.ok) setHealth((await healthResponse.json()) as HealthResponse);
      else setHealth(null);
    } catch (error) {
      setHealth(null);
      setForecastError(error instanceof Error ? error.message : "Could not connect to the prediction service.");
      setForecast(null);
    } finally {
      setForecastLoading(false);
    }
  }, [days]);

  useEffect(() => { void loadForecast(days); }, [loadForecast, days]);
  useEffect(() => {
    setValues((current) => ({ ...current, when: new Date().toISOString().slice(0, 16) }));
  }, []);

  const series = useMemo(() => forecast?.forecast ?? [], [forecast]);
  const peak = useMemo(() => series.reduce<ForecastPoint | null>((top, point) => !top || point.P_pred > top.P_pred ? point : top, null), [series]);
  const estimatedEnergy = useMemo(() => series.reduce((sum, point) => sum + point.P_pred, 0) / 1000, [series]);
  const latestTime = series.length ? series[series.length - 1].time : "";

  async function submitPrediction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const when = new Date(`${values.when}:00Z`);
    const hourAngle = (2 * Math.PI * when.getUTCHours()) / 24;
    const monthAngle = (2 * Math.PI * (when.getUTCMonth() + 1)) / 12;
    const payload = {
      "Gb(i)": Number(values.direct), "Gd(i)": Number(values.diffuse), "Gr(i)": Number(values.reflected),
      H_sun: Number(values.elevation), T2m: Number(values.temperature), WS10m: Number(values.wind),
      hour_sin: Math.sin(hourAngle), hour_cos: Math.cos(hourAngle), month_sin: Math.sin(monthAngle), month_cos: Math.cos(monthAngle),
    };
    setPredictionLoading(true);
    setPredictionError("");
    setPrediction(null);
    try {
      const response = await fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const responseText = await response.text();
      let data: { detail?: string; P_pred?: number };
      try {
        data = JSON.parse(responseText) as { detail?: string; P_pred?: number };
      } catch {
        throw new Error("Could not read the API response. Check that the FastAPI service is running at SOLAR_API_URL.");
      }
      if (!response.ok) throw new Error(data.detail || "Prediction request failed.");
      if (typeof data.P_pred !== "number") throw new Error("The API response did not include a predicted power value.");
      setPrediction(data.P_pred);
    } catch (error) {
      setPredictionError(error instanceof Error ? error.message : "Could not connect to the prediction service.");
    } finally {
      setPredictionLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#forecast" onClick={() => setView("forecast")} aria-label="Sousse Solar home">
          <span className="brand-mark"><Icon name="sun" size={22} /></span>
          <span className="brand-name">Sousse Solar<small>POWER FORECAST</small></span>
        </a>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          <button className={`nav-item ${view === "forecast" ? "active" : ""}`} onClick={() => setView("forecast")}><Icon name="chart" /><span>Forecast</span></button>
          <button className={`nav-item ${view === "prediction" ? "active" : ""}`} onClick={() => setView("prediction")}><Icon name="bolt" /><span>Single prediction</span></button>
        </nav>
        <div className="sidebar-bottom">
          <div className="location-block"><span className="location-icon"><Icon name="pin" size={17} /></span><span><strong>Sousse, Tunisia</strong><small>36.45° N · 10.73° E</small></span></div>
          <div className="sidebar-rule" />
          <div className="model-note"><span className={`status-dot ${health ? "online" : "offline"}`} /><span>{health ? "Prediction model ready" : "Checking prediction model"}</span></div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar"><div className="breadcrumbs"><span>Workspace</span><span className="crumb-divider">/</span><strong>{view === "forecast" ? "Forecast" : "Single prediction"}</strong></div><div className="topbar-meta"><span className="utc-chip"><Icon name="clock" size={15} /> UTC</span><span className={`service-pill ${health ? "service-up" : "service-unknown"}`}><span className="status-dot" />{health ? "API connected" : "API status unavailable"}</span></div></header>

        <div className="content">
          {view === "forecast" ? <>
            <div className="page-heading"><div><h1>Solar forecast</h1><p>Hourly PV power outlook for Sousse, Tunisia.</p></div><button className="refresh-button" onClick={() => void loadForecast(days)} disabled={forecastLoading}><Icon name="refresh" size={17} /><span>{forecastLoading ? "Updating…" : "Refresh forecast"}</span></button></div>

            <section className="forecast-section" aria-labelledby="forecast-title">
              <div className="section-header"><div><div className="section-title-row"><h2 id="forecast-title">Expected power</h2><span className="unit-tag">W</span></div><p>Predicted output by hour · timestamps in UTC</p></div><label className="select-wrap"><span className="sr-only">Forecast duration</span><select value={days} onChange={(event) => setDays(Number(event.target.value))}>{[1, 2, 3, 5, 7].map((value) => <option key={value} value={value}>{value} {value === 1 ? "day" : "days"}</option>)}</select><span className="select-chevron">⌄</span></label></div>
              {forecastError ? <ErrorNotice message={forecastError} onRetry={() => void loadForecast(days)} /> : forecastLoading && !forecast ? <div className="chart-skeleton"><div /><div /><div /></div> : <>
                <div className="chart-summary"><div><span className="summary-label">Peak predicted power</span><strong>{peak ? formatPower(peak.P_pred) : "—"}<small> W</small></strong>{peak && <span className="summary-context">{formatDay(peak.time)} · {formatHour(peak.time)} UTC</span>}</div><div className="summary-separator" /><div><span className="summary-label">Approx. forecast energy</span><strong>{series.length ? estimatedEnergy.toFixed(1) : "—"}<small> kWh</small></strong><span className="summary-context">Based on predicted W × 1 hour</span></div><div className="summary-right"><span className="forecast-range"><span className="range-mark" /> Next {days} {days === 1 ? "day" : "days"}</span><span className="summary-context">{series.length ? `${series.length} hourly points` : "Waiting for forecast"}</span></div></div>
                <ForecastChart points={series} />
              </>}
              <div className="chart-footer"><span><span className="legend-line" /> Predicted PV power</span><span>Source: model forecast endpoint</span></div>
            </section>

            <section className="lower-grid">
              <div className="hourly-panel">
                <div className="panel-heading"><div><h2>Hourly outlook</h2><p>Expected power across the selected window</p></div><span className="record-count">{series.length} points</span></div>
                {forecastError ? <div className="table-empty">Hourly results are unavailable while the API is disconnected.</div> : <div className="table-scroll"><table><thead><tr><th scope="col">Date · UTC</th><th scope="col">Time</th><th scope="col" className="numeric">Predicted power</th></tr></thead><tbody>{(forecastLoading && !forecast ? [] : series.slice(0, 10)).map((point) => <tr key={point.time}><td>{formatDay(point.time)}</td><td>{formatHour(point.time)}</td><td className="numeric power-cell">{formatPower(point.P_pred)} <span>W</span></td></tr>)}</tbody></table>{series.length > 10 && <div className="table-footnote">Showing the first 10 hours. The chart covers all {series.length} forecast hours.</div>}{!forecastLoading && !forecastError && series.length === 0 && <div className="table-empty">No hourly forecast points were returned.</div>}</div>}
              </div>
              <aside className="insight-panel"><div className="insight-icon"><Icon name="sun" size={19} /></div><h2>Forecast notes</h2><p>Hourly values are model predictions from the API using the weather forecast for Sousse.</p><div className="insight-divider" /><div className="insight-item"><span className="insight-number">{series.length}</span><span>hourly predictions returned</span></div><div className="insight-item"><span className="insight-number">{latestTime ? formatDay(latestTime) : "—"}</span><span>last forecast date</span></div><div className="approx-note"><span className="approx-mark">i</span><span>Energy is an estimate: each hourly power prediction is treated as sustained for one hour.</span></div></aside>
            </section>

            <div className="page-footer"><span>Forecast data provided by the Sousse Solar Power API.</span><span>{health?.model ? `Model · ${health.model}` : "Model details unavailable"}</span></div>
          </> : <>
            <div className="page-heading"><div><h1>Single prediction</h1><p>Estimate PV power from one set of solar and weather measurements.</p></div><button className="back-link" onClick={() => setView("forecast")}>Back to forecast <Icon name="arrow" size={16} /></button></div>
            <div className="prediction-layout">
              <form className="prediction-form" onSubmit={submitPrediction}>
                <div className="form-heading"><div className="form-icon"><Icon name="bolt" size={19} /></div><div><h2>Observation inputs</h2><p>Enter irradiance and weather values for one hour.</p></div></div>
                <div className="form-grid">
                  <label className="field"><span>Direct irradiance <b>Gb(i)</b></span><div className="input-unit"><input type="number" min="0" step="any" required value={values.direct} onChange={(event) => setValues({ ...values, direct: event.target.value })} /><em>W/m²</em></div></label>
                  <label className="field"><span>Diffuse irradiance <b>Gd(i)</b></span><div className="input-unit"><input type="number" min="0" step="any" required value={values.diffuse} onChange={(event) => setValues({ ...values, diffuse: event.target.value })} /><em>W/m²</em></div></label>
                  <label className="field"><span>Ground reflected <b>Gr(i)</b></span><div className="input-unit"><input type="number" min="0" step="any" required value={values.reflected} onChange={(event) => setValues({ ...values, reflected: event.target.value })} /><em>W/m²</em></div></label>
                  <label className="field"><span>Sun elevation <b>H_sun</b></span><div className="input-unit"><input type="number" min="0" max="90" step="any" required value={values.elevation} onChange={(event) => setValues({ ...values, elevation: event.target.value })} /><em>°</em></div></label>
                  <label className="field"><span>Air temperature <b>T2m</b></span><div className="input-unit"><input type="number" step="any" required value={values.temperature} onChange={(event) => setValues({ ...values, temperature: event.target.value })} /><em>°C</em></div></label>
                  <label className="field"><span>Wind speed <b>WS10m</b></span><div className="input-unit"><input type="number" min="0" step="any" required value={values.wind} onChange={(event) => setValues({ ...values, wind: event.target.value })} /><em>m/s</em></div></label>
                  <label className="field field-wide"><span>Observation time <b>used to derive hour and month features</b></span><input type="datetime-local" required value={values.when} onChange={(event) => setValues({ ...values, when: event.target.value })} /><small>Enter the observation time in UTC. The model derives its hour and month inputs from this timestamp.</small></label>
                </div>
                <div className="form-actions"><span>Prediction is returned in watts.</span><button className="primary-button" type="submit" disabled={predictionLoading}>{predictionLoading ? "Calculating…" : "Calculate power"}<Icon name="arrow" size={16} /></button></div>
                {predictionError && <ErrorNotice message={predictionError} />}
              </form>
              <aside className={`result-panel ${prediction !== null ? "has-result" : ""}`} aria-live="polite">
                <div className="result-icon"><Icon name="chart" size={19} /></div><span className="result-label">PREDICTED PV POWER</span>
                {prediction !== null ? <><strong className="result-number">{formatPower(prediction)}<small> W</small></strong><p>Model output for the observation you entered.</p><button className="result-reset" onClick={() => setPrediction(null)}>Clear result</button></> : predictionLoading ? <><div className="result-pulse" /><p>Running the prediction model…</p></> : <><strong className="result-placeholder">—</strong><p>Your predicted power will appear here after calculation.</p></>}
                {predictionError && <div className="result-error">{predictionError}</div>}
              </aside>
            </div>
            <div className="page-footer"><span>The API validates each feature before prediction.</span><span>{health?.features?.length ?? 10} model features · Sousse Solar API</span></div>
          </>}
        </div>
      </section>
    </main>
  );
}
