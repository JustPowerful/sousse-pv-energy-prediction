# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js, as requested.

## Users

Assumption: people who want to inspect or use the Sousse solar power prediction service. The primary audience is not specified.

## Product Purpose

Provide a web interface to the Sousse Solar Power API for checking service health, obtaining hourly PV power forecasts, and requesting a single power prediction from supplied weather and solar features.

## Positioning

Uses the existing trained PV model and Open-Meteo-backed forecast endpoints for Sousse; the frontend consumes the backend rather than duplicating its prediction logic.

## Operating Context

Assumption: users review forecast power over a selected 1–7 day horizon and may use a manual prediction form when they have one observation's feature values.

## Capabilities and Constraints

- `GET /health` returns model status and required feature names.
- `POST /predict` accepts ten numeric features and returns predicted watts.
- `GET /forecast?forecast_days=1..7` returns hourly predicted watts and UTC timestamps.
- The API also exposes PNG forecast and energy plots.
- API base URL must be configurable because deployment topology is unspecified.
- Forecast energy is approximate, not measured energy yield.
- Workflow priority is undecided; forecast monitoring is a provisional default.

## Evidence on Hand

The FastAPI source and endpoint documentation in `main.py` and `README.md`; no customer, performance, or measured-yield claims are provided.

## Product Principles

- Present backend results with their units and timestamps.
- Keep forecast and manual prediction workflows grounded in the actual API contracts.
- Make API failures and service health visible and actionable.
- Label approximate forecast energy clearly if it is displayed.
