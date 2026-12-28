# Smart Energy Calculator

[![Tests](https://github.com/sri-pranav-r/smart-energy-calculator/actions/workflows/tests.yml/badge.svg)](https://github.com/sri-pranav-r/smart-energy-calculator/actions/workflows/tests.yml)

A web app that estimates how much electricity your appliances use and what it costs. It uses weather history for your state to predict next month's temperature, and adjusts appliances such as air conditioners and geysers to match.

![Dashboard with daily energy, monthly energy and the estimated bill](docs/images/dashboard.png)

## Features
- Add appliances from a list, or your own, with their power rating and daily hours
- Daily and monthly energy, the estimated bill, and each appliance's share of the cost
- A report from a C engine that adjusts for predicted temperature
- Suggestions and alerts for heavy use, and the savings from one hour less per day
- Weather from [Open-Meteo](https://open-meteo.com), with no API key

![Analytics tab with energy use per appliance](docs/images/analytics.png)

## Quick start
You need [Node.js](https://nodejs.org) 20 or newer and GCC (on Windows, MinGW-w64).

```bash
git clone https://github.com/sri-pranav-r/smart-energy-calculator.git
cd smart-energy-calculator
npm install
npm run build    # compiles the C engine
npm start
```

Open http://localhost:3000. Run `npm run build` again after changing `engine/SmartEnergy.c`. Opening `index.html` directly won't work, because calculations go through the server.

## How it works
1. The page gets the current temperature, and the average for this month and next month over the last five years.
2. The server checks the values and passes them to the C engine.
3. The engine fits a straight line through the yearly differences to predict how much warmer or cooler next month will be.
4. It adjusts weather-dependent appliances for each degree warmer: air conditioner +5%, cooler +4%, fan +2%, refrigerator +1% and geyser -3%.

The bill uses a flat Rs 8 per kWh. The cards at the top of the dashboard show unadjusted usage, so they can differ from the report. The suggestions labelled "AI" in the app come from fixed rules, not a trained model.

## Project structure
```
server.js             Express server: checks input and runs the engine
engine/
  SmartEnergy.c       prediction and energy calculation
  build.js            compiles the engine on Windows, macOS or Linux
public/               the web page: index.html, script.js, style.css
tests/                tests that run the server and engine together
```

## Tests
```bash
npm run build
npm test
```

GitHub Actions runs them on Linux and Windows.

## License
MIT. See [LICENSE](LICENSE).
