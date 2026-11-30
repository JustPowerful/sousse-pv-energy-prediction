# Sousse Solar Power API

A small FastAPI service that predicts PV power (`P`, in watts) from the model's weather and solar features, and forecasts future power using Open-Meteo.

## Run locally

```bash
uv sync
uv run uvicorn main:app --reload
```

Open [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) for interactive API documentation.

## Endpoints

- `GET /health` — service and model status.
- `POST /predict` — predicts power for one observation. Supply all ten model features:

```json
{
  "Gb(i)": 420,
  "Gd(i)": 90,
  "Gr(i)": 15,
  "H_sun": 48,
  "T2m": 25,
  "WS10m": 3,
  "hour_sin": 0.5,
  "hour_cos": -0.866,
  "month_sin": 0.5,
  "month_cos": -0.866
}
```

- `GET /forecast?forecast_days=3` — returns hourly expected power from Open-Meteo, for 1–7 days.
- `GET /forecast/plot?forecast_days=3` — returns a PNG plot of that forecast.
- `GET /forecast/energy-plot?forecast_days=3` — returns a PNG bar chart of approximate daily energy and the forecast-period total, in `kWh`.

The forecast endpoints use Sousse coordinates and the same solar geometry and feature calculations as the original script. The energy chart estimates each hourly prediction as power sustained for one hour, then sums `W × 1 hour` and converts to `kWh`. This is an approximate forecast, not a measured energy yield. Both plot endpoints can be opened directly in a browser.

## Next.js dashboard

The `frontend/` directory contains a Next.js dashboard for hourly forecasts and single-observation predictions. It proxies requests to this API through Next.js, so the browser does not need cross-origin access.

Run the API and dashboard in separate terminals:

```bash
uv sync  # once, to prepare the backend environment
uv run uvicorn main:app --reload
cd frontend
npm install
npm run dev
```

The dashboard defaults to `http://127.0.0.1:8000` for the API. Set `SOLAR_API_URL` in `frontend/.env.local` if the backend is hosted elsewhere; see `frontend/.env.example`.
