// Runs the real server and C engine. Build the engine first: npm run build
const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const app = require("../server");

const steady = [2021, 2022, 2023, 2024, 2025].map(year => ({ year, diff: 2 })); // next month is always 2 C warmer
let server;
let base;

before(async () => {
    server = await new Promise(resolve => {
        const s = app.listen(0, () => resolve(s));
    });
    base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const calculate = body =>
    fetch(`${base}/calculate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

const report = async appliances => {
    const res = await calculate({ appliances, currentTemp: 25, weatherDiffs: steady });
    assert.equal(res.status, 200);
    return (await res.json()).result;
};

test("an appliance that ignores the weather uses power x hours", async () => {
    const text = await report([{ name: "tv", power: "100", hours: "5" }]);
    assert.match(text, /Predicted Daily Energy : 0\.50 kWh/);
    assert.match(text, /Predicted Monthly Energy : 15\.00 kWh/);
    assert.match(text, /Predicted Bill : Rs 120\.00/);
});

test("air conditioning uses 5% more for each degree warmer", async () => {
    const text = await report([{ name: "ac", power: 1000, hours: 10 }]);
    assert.match(text, /Predicted Daily Energy : 11\.00 kWh/);
    assert.match(text, /Predicted Temperature : 27\.00 C/);
});

test("the prediction follows a rising trend to the next year", async () => {
    const weatherDiffs = [1, 2, 3, 4, 5].map((diff, i) => ({ year: 2021 + i, diff }));
    const res = await calculate({ appliances: [{ name: "tv", power: 1, hours: 1 }], currentTemp: 20, weatherDiffs });
    assert.match((await res.json()).result, /Temperature Change : 6\.00 C/);
});

test("odd names cannot add lines to the engine's input", async () => {
    const text = await report([{ name: "lamp 1 1\nheater 5000 24", power: 100, hours: 10 }]);
    assert.match(text, /Predicted Daily Energy : 1\.00 kWh/);
});

test("requests at the same time don't mix", async () => {
    const texts = await Promise.all([1, 2, 3, 4, 5].map(n => report([{ name: "tv", power: n * 1000, hours: 1 }])));
    texts.forEach((text, i) => assert.ok(text.includes(`Predicted Daily Energy : ${i + 1}.00 kWh`)));
});

test("bad input is refused", async () => {
    const good = { appliances: [{ name: "tv", power: 100, hours: 5 }], currentTemp: 25, weatherDiffs: steady };
    const bad = [
        {},
        { ...good, appliances: [] },
        { ...good, appliances: [{ name: "tv", power: 100, hours: 25 }] },
        { ...good, appliances: [{ name: "tv", power: "abc", hours: 5 }] },
        { ...good, currentTemp: null },
        { ...good, weatherDiffs: Array(11).fill({ year: 2025, diff: 1 }) },
    ];
    for (const body of bad) assert.equal((await calculate(body)).status, 400, JSON.stringify(body));
});

test("only the public folder is served", async () => {
    assert.equal((await fetch(`${base}/`)).status, 200);
    assert.equal((await fetch(`${base}/server.js`)).status, 404);
});
