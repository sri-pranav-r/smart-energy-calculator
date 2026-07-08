const express = require("express");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const cors = require("cors");

const app = express();
const PORT = 3000;
const enginePath = path.join(__dirname, process.platform === "win32" ? "SmartEnergy.exe" : "SmartEnergy");

app.use(express.json());
app.use(cors());
app.use(express.static(__dirname));

app.post("/calculate", (req, res) => {
    const appliances = req.body.appliances || [];
    const currentTemp = req.body.currentTemp || 0;
    const weatherDiffs = req.body.weatherDiffs || [];

    let inputData = "";
    inputData += `CURRENT_TEMP ${currentTemp}\n`;
    inputData += "WEATHER\n";

    weatherDiffs.forEach(item => {
        inputData += `${item.year} ${item.diff}\n`;
    });

    inputData += "APPLIANCES\n";

    appliances.forEach(app => {
        inputData += `${app.name} ${app.power} ${app.hours}\n`;
    });

    fs.writeFileSync(path.join(__dirname, "input.txt"), inputData);

    if (!fs.existsSync(enginePath)) {
        return res.status(500).send("SmartEnergy executable not found. Run npm run build:c first.");
    }

    execFile(enginePath, { cwd: __dirname }, error => {
        if (error) {
            console.log(error);
            return res.status(500).send("Error running C program");
        }

        const output = fs.readFileSync(path.join(__dirname, "output.txt"), "utf8");
        res.json({ result: output });
    });
});

const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

setInterval(() => {}, 1000);
