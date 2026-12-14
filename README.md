# Smart Renewable Energy Optimizer, Sousse

A research project exploring machine learning approaches for photovoltaic (PV) power generation forecasting and renewable energy optimization in Sousse, Tunisia.

The study uses PVGIS photovoltaic simulation data alongside historical meteorological data to investigate how solar irradiance, weather conditions, and time-related variables affect estimated PV power output. It also explores household electricity consumption as part of the broader energy-management context.

## Research objectives

- Study photovoltaic power generation patterns for Sousse.
- Examine the relationship between solar irradiance, meteorological conditions, and PV output.
- Compare regression models for estimating PV power generation.
- Evaluate how model performance changes when irradiance measurements are excluded.
- Provide a forecasting component that can support a wider renewable energy optimization system.

## Data sources

| Dataset | Source | Purpose |
|---|---|---|
| Solar and PV generation data | [PVGIS](https://re.jrc.ec.europa.eu/pvg_tools/en/) | Simulated photovoltaic output and solar-radiation variables for the Sousse location. |
| Historical weather data | [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) | Meteorological variables such as temperature, humidity, cloud cover, radiation, and wind. |
| Household consumption | Synthetic household consumption dataset | Used to explore household electricity-demand patterns in the wider optimization context. |

The PVGIS dataset is based on PV system simulation data. It should therefore be interpreted as simulated output under the selected system and location assumptions, not as direct measurements from an operating solar installation.

## Methodology

The research notebook covers the following workflow:

1. **Data preparation:** Load and clean the PVGIS, weather, and household-consumption datasets.
2. **Data integration:** Align solar and meteorological observations by timestamp.
3. **Feature engineering:** Prepare weather, solar-position, and cyclical time features, including hour and month encodings.
4. **Model comparison:** Train and compare three regression algorithms:
   - Linear Regression
   - Random Forest Regressor
   - HistGradientBoosting Regressor
5. **Time-aware evaluation:** Use a chronological train/test split, keeping the final two years for testing, and apply five-fold `TimeSeriesSplit` cross-validation on the training period.
6. **Model selection:** Compare predictions using MAE, RMSE, and R².

### Irradiance feature experiment

An important part of the study is comparing two feature configurations:

- **With irradiance:** Includes direct, diffuse, and reflected irradiance-related variables.
- **Without irradiance:** Uses weather, solar-position, and time features without those irradiance inputs.

This comparison matters because PVGIS calculates its simulated PV output using irradiance inputs. Including those variables can make the task close to reproducing the simulation relationship, resulting in very high scores. The no-irradiance experiment is a more challenging assessment of how well the model estimates PV output from other available conditions.

## Results

In the notebook's reported test evaluation, HistGradientBoosting achieved the lowest RMSE among the tested models in both feature configurations:

| Feature configuration | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|
| With irradiance | 8.237 W | 16.307 W | 0.9998 |
| Without irradiance | 208.585 W | 449.455 W | 0.8794 |

These results should be interpreted in the context of the PVGIS simulation dataset and the selected features. In particular, the near-perfect score in the irradiance configuration does not by itself demonstrate equivalent accuracy when forecasting real-world production from weather forecasts.

## Repository structure

```text
.
├── energy-optimizer/                  # Energy optimization component
├── frontend/                           # User interface
└── smart_energy_research_project.ipynb # Research notebook and model evaluation
```

## Research notebook

The main research workflow is documented in:

`smart_energy_research_project.ipynb`

The notebook was developed for Python and Google Colab. It includes data loading, preprocessing, feature engineering, model comparison, evaluation, and training/export of the selected HistGradientBoosting model.

## Running the research

1. Open `smart_energy_research_project.ipynb` in [Google Colab](https://colab.research.google.com/) or a local Jupyter environment.
2. Install the notebook dependencies:

   ```bash
   pip install pandas numpy matplotlib seaborn scikit-learn joblib
   ```

3. Obtain the datasets from their respective sources and prepare the CSV files expected by the notebook:
   - `sousse_solar.csv`
   - `sousse_weather.csv`
   - `sousse_consumption_synthetic.csv`
4. Update the data paths in the notebook to match your environment.
5. Run the notebook cells in order.

The notebook currently contains Google Drive paths from its original Colab workflow, so those paths must be adjusted when running locally.

## Technologies

- Python
- Pandas and NumPy
- Matplotlib and Seaborn
- Scikit-learn
- Joblib
- Google Colab / Jupyter Notebook

## Scope and limitations

This is an applied research and prototype project focused on a specific geographic context, Sousse, Tunisia. The PV generation data comes from PVGIS simulations, and the household consumption data is synthetic. Consequently, the results are useful for studying relationships and testing forecasting methods, but should not be treated as a field validation of a deployed PV installation or as a guarantee of real-world energy savings.

## Author

**Ahmed Amine Doudech**

GitHub: [@JustPowerful](https://github.com/JustPowerful)
