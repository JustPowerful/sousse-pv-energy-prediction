"""FastAPI service for solar power predictions."""

import sys
from pathlib import Path
from typing import Annotated

import joblib
import numpy as np
import pandas as pd
import pvlib # Photovoltaic system modeling library this helps to calculate solar position and irradiance on tilted planes
import requests
import sklearn._loss.loss
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import Response
from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure
from pydantic import BaseModel, Field

# The model was saved with a legacy module path for scikit-learn's loss class.
sys.modules.setdefault("_loss", sklearn._loss.loss)

MODEL_PATH = Path(__file__).with_name("sousse_solar_final_model.joblib")
bundle = joblib.load(MODEL_PATH)
if isinstance(bundle, dict):
    model = bundle["model"]
    features = list(bundle["features"])
else:
    model = bundle
    features = list(model.feature_names_in_)

LAT, LON = 36.45, 10.73
TILT, PVGIS_AZIMUTH, ALBEDO = 30, 0, 0.2
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

app = FastAPI(
    title="Sousse Solar Power API",
    description="Predict PV power from weather features or Open-Meteo forecasts.",
    version="1.0.0",
)


class PredictionInput(BaseModel):
    """One observation using the ten features expected by the trained model."""

    Gb_i: float = Field(alias="Gb(i)", description="Direct irradiance on tilted plane (W/m²)")
    Gd_i: float = Field(alias="Gd(i)", description="Sky diffuse irradiance on tilted plane (W/m²)")
    Gr_i: float = Field(alias="Gr(i)", description="Ground reflected irradiance on tilted plane (W/m²)")
    H_sun: float = Field(ge=0, description="Solar elevation above horizon (degrees)")
    T2m: float = Field(description="Air temperature at 2 m (°C)")
    WS10m: float = Field(ge=0, description="Wind speed at 10 m (m/s)")
    hour_sin: float = Field(ge=-1, le=1)
    hour_cos: float = Field(ge=-1, le=1)
    month_sin: float = Field(ge=-1, le=1)
    month_cos: float = Field(ge=-1, le=1)

    def model_row(self) -> dict[str, float]:
        values = self.model_dump(by_alias=True)
        return {name: values[name] for name in features}


def fetch_openmeteo(forecast_days: int) -> pd.DataFrame:
    params = {
        "latitude": LAT,
        "longitude": LON,
        "hourly": "temperature_2m,wind_speed_10m,shortwave_radiation,direct_normal_irradiance,diffuse_radiation",
        "wind_speed_unit": "ms",
        "timezone": "UTC",
        "forecast_days": forecast_days,
    }
    try:
        response = requests.get(OPEN_METEO_URL, params=params, timeout=30)
        response.raise_for_status()
        hourly = response.json()["hourly"]
    except (requests.RequestException, ValueError, KeyError) as exc:
        raise HTTPException(status_code=502, detail=f"Could not retrieve weather forecast: {exc}") from exc
    data = pd.DataFrame(hourly)
    data["time"] = pd.to_datetime(data["time"])
    return data.set_index("time")


def build_features(raw: pd.DataFrame) -> pd.DataFrame:
    # Get rid of NaNs in irradiance columns, which can happen at night.
    # Instead of dropping rows, we forward-fill and then fill remaining NaNs with 0.
    data = raw.copy().ffill().fillna(0) 
    # Compute solar position and irradiance on tilted plane using pvlib.
    # mid: Use the midpoint of each hour to compute solar position, since Open-Meteo provides hourly forecasts.
    # This shifts the index back by 30 minutes, then localizes to UTC for pvlib.
    mid = (data.index - pd.Timedelta(minutes=30)).tz_localize("UTC")
    # labels: Shift the index back by 1 hour to align with the midpoint used for solar position calculations.
    # This ensures that the features correspond to the correct time for prediction.
    labels = data.index - pd.Timedelta(hours=1)
    # Compute solar position and irradiance on tilted plane using pvlib.
    sun = pvlib.solarposition.get_solarposition(mid, LAT, LON)
    data["H_sun"] = np.clip(np.asarray(sun["apparent_elevation"]), 0, None)
    # Computer plane-of-array irradiance on the tilted PV panel using the Hay-Davies model.
    poa = pvlib.irradiance.get_total_irradiance(
        surface_tilt=TILT,
        surface_azimuth=180 + PVGIS_AZIMUTH,
        solar_zenith=np.asarray(sun["apparent_zenith"]),
        solar_azimuth=np.asarray(sun["azimuth"]),
        dni=np.asarray(data["direct_normal_irradiance"]),
        ghi=np.asarray(data["shortwave_radiation"]),
        dhi=np.asarray(data["diffuse_radiation"]),
        dni_extra=np.asarray(pvlib.irradiance.get_extra_radiation(mid)),
        albedo=ALBEDO,
        model="haydavies",
    )
    # Add the plane-of-array irradiance components to the feature DataFrame, ensuring no negative values.
    data["Gb(i)"] = np.clip(np.nan_to_num(np.asarray(poa["poa_direct"])), 0, None)
    data["Gd(i)"] = np.clip(np.nan_to_num(np.asarray(poa["poa_sky_diffuse"])), 0, None)
    data["Gr(i)"] = np.clip(np.nan_to_num(np.asarray(poa["poa_ground_diffuse"])), 0, None)
    data["T2m"] = data["temperature_2m"] # Air temperature at 2 m (°C)
    data["WS10m"] = data["wind_speed_10m"] # Wind speed at 10 m (m/s)
    data.index = labels # Shift the index back by 1 hour to align with the midpoint used for solar position calculations.
    data["hour_sin"] = np.sin(2 * np.pi * data.index.hour / 24) # Sine and cosine transformations of the hour of the day to capture cyclical patterns in solar power generation.
    data["hour_cos"] = np.cos(2 * np.pi * data.index.hour / 24) # Sine and cosine transformations of the hour of the day to capture cyclical patterns in solar power generation.
    data["month_sin"] = np.sin(2 * np.pi * data.index.month / 12) # Sine and cosine transformations of the month of the year to capture seasonal variations in solar power generation.
    data["month_cos"] = np.cos(2 * np.pi * data.index.month / 12) # Sine and cosine transformations of the month of the year to capture seasonal variations in solar power generation.
    return data


def predict_frame(data: pd.DataFrame) -> pd.DataFrame:
    result = data.copy()
    result["P_pred"] = np.clip(model.predict(result[features]), 0, None)
    return result


@app.get("/")
def root():
    return {"name": "Sousse Solar Power API", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_PATH.name, "features": features}


@app.post("/predict")
def predict(payload: PredictionInput):
    row = pd.DataFrame([payload.model_row()], columns=features)
    power = float(np.clip(model.predict(row)[0], 0, None))
    return {"P_pred": power, "unit": "W"}


def get_forecast(forecast_days: int) -> pd.DataFrame:
    return predict_frame(build_features(fetch_openmeteo(forecast_days)))


def daily_energy_kwh(data: pd.DataFrame) -> pd.Series:
    """Approximate daily energy by treating each forecast value as one hour of power."""
    return data["P_pred"].resample("D").sum() / 1000


def png_response(figure: Figure) -> Response:
    from io import BytesIO

    image = BytesIO()
    FigureCanvasAgg(figure).print_png(image)
    return Response(content=image.getvalue(), media_type="image/png")


@app.get("/forecast")
def forecast(forecast_days: Annotated[int, Query(ge=1, le=7)] = 3):
    data = get_forecast(forecast_days)
    return {
        "location": {"latitude": LAT, "longitude": LON},
        "unit": "W",
        "forecast": [
            {"time": timestamp.isoformat(), "P_pred": round(float(power), 2)}
            for timestamp, power in data["P_pred"].items()
        ],
    }


@app.get("/forecast/plot")
def forecast_plot(forecast_days: Annotated[int, Query(ge=1, le=7)] = 3):
    data = get_forecast(forecast_days)
    figure = Figure(figsize=(11, 4), constrained_layout=True)
    axis = figure.subplots()
    axis.plot(data.index, data["P_pred"], color="#e99b24", linewidth=2)
    axis.set(title="Expected PV power in Sousse", xlabel="Time (UTC)", ylabel="Power (W)")
    axis.grid(True, alpha=0.25)
    return png_response(figure)


@app.get("/forecast/energy-plot")
def forecast_energy_plot(forecast_days: Annotated[int, Query(ge=1, le=7)] = 3):
    data = get_forecast(forecast_days)
    daily_energy = daily_energy_kwh(data)
    total_energy = float(daily_energy.sum())

    figure = Figure(figsize=(10, 4), constrained_layout=True)
    axis = figure.subplots()
    bars = axis.bar(daily_energy.index.strftime("%b %d"), daily_energy.values, color="#4c9a70")
    axis.set(
        title=f"Approximate forecast energy in Sousse — total {total_energy:.2f} kWh",
        xlabel="Forecast day (UTC)",
        ylabel="Energy (kWh)",
    )
    axis.grid(axis="y", alpha=0.25)
    axis.bar_label(bars, fmt="%.2f kWh", padding=3)
    axis.margins(y=0.18)
    return png_response(figure)
