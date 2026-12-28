// Serves the web page and runs the C engine for each calculation.
const { execFile } = require("child_process");
const express = require("express");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ENGINE = path.join(__dirname, "engine", process.platform === "win32" ? "SmartEnergy.exe" : "SmartEnergy");
const MAX_YEARS = 10; // the engine's limit

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Turns the request into the engine's input file, or throws if a value is missing or out of range.
function buildInput({ appliances, currentTemp, weatherDiffs } = {}) {
    const number = (value, label, min = -Infinity, max = Infinity) => {
        const n = value === null || value === "" ? NaN : Number(value);
        if (!Number.isFinite(n) || n < min || n > max) throw new Error(`Invalid ${label}`);
        return n;
    };

    if (!Array.isArray(appliances) || appliances.length === 0) throw new Error("Add at least one appliance");
    if (!Array.isArray(weatherDiffs) || weatherDiffs.length < 2 || weatherDiffs.length > MAX_YEARS) {
        throw new Error(`Weather history must cover 2 to ${MAX_YEARS} years`);
    }

    const lines = [`CURRENT_TEMP ${number(currentTemp, "temperature")}`, "WEATHER"];
    for (const item of weatherDiffs) {
        lines.push(`${number(item.year, "year")} ${number(item.diff, "temperature difference")}`);
    }
    lines.push("APPLIANCES");
    for (const item of appliances) {
        // The engine reads names as one word of up to 49 characters
        const name = String(item.name ?? "").replace(/[^\w-]/g, "").slice(0, 49) || "custom";
        lines.push(`${name} ${number(item.power, "power", 0)} ${number(item.hours, "hours", 0, 24)}`);
    }
    return lines.join("\n") + "\n";
}

// The engine reads input.txt and writes output.txt in its working folder, so each request gets its own.
async function runEngine(input) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "smart-energy-"));
    try {
        await fs.writeFile(path.join(dir, "input.txt"), input);
        await new Promise((resolve, reject) => {
            execFile(ENGINE, { cwd: dir, timeout: 5000 }, error => (error ? reject(error) : resolve()));
        });
        return await fs.readFile(path.join(dir, "output.txt"), "utf8");
    } finally {
        await fs.rm(dir, { recursive: true, force: true });
    }
}

app.post("/calculate", async (req, res) => {
    let input;
    try {
        input = buildInput(req.body);
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }

    try {
        res.json({ result: await runEngine(input) });
    } catch (error) {
        console.error(error);
        const missing = error.code === "ENOENT";
        res.status(500).json({
            error: missing ? "The C engine is not built. Run: npm run build" : "The calculation failed",
        });
    }
});

if (require.main === module) {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

module.exports = app;
