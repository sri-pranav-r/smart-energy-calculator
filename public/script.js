async function getWeather(city)
{
    // Get coordinates

    const geoResponse =
    await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${city}`
    );

    const geoData =
    await geoResponse.json();

    const lat =
    geoData.results[0].latitude;

    const lon =
    geoData.results[0].longitude;

    // Get current weather

    const weatherResponse =
    await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m`
    );

    const weatherData =
    await weatherResponse.json();

    return weatherData.current.temperature_2m;
}
async function getCoordinates(city)
{
    const response =
    await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${city}`
    );

    const data =
    await response.json();
    
    

    return {
        lat: data.results[0].latitude,
        lon: data.results[0].longitude
    };
}

async function getMonthlyAverage(
    lat,
    lon,
    year,
    month
)
{
    const mm =
    String(month)
    .padStart(2, "0");

    const response =
    await fetch(
`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${year}-${mm}-01&end_date=${year}-${mm}-28&daily=temperature_2m_mean`
    );

    const data =
    await response.json();

    const temps =
    data.daily.temperature_2m_mean;

    let sum = 0;

    temps.forEach(temp => {
        sum += temp;
    });

    return sum / temps.length;
}

async function buildWeatherDiffs(city)
{
    const coords =
    await getCoordinates(city);

    const currentMonth =
    new Date().getMonth() + 1;

    // After December comes January of the following year
    const nextMonth =
    currentMonth % 12 + 1;

    const nextMonthYearOffset =
    currentMonth === 12 ? 1 : 0;

    // The last five complete years
    const lastYear =
    new Date().getFullYear() - 1;

    let weatherDiffs = [];

    for(
        let year = lastYear - 4;
        year <= lastYear;
        year++
    )
    {
        const currentAvg =
        await getMonthlyAverage(
            coords.lat,
            coords.lon,
            year,
            currentMonth
        );

        const nextAvg =
        await getMonthlyAverage(
            coords.lat,
            coords.lon,
            year + nextMonthYearOffset,
            nextMonth
        );

        weatherDiffs.push({
            year: year,
            diff:
            nextAvg - currentAvg
        });
    }

    return weatherDiffs;
}
let appliances = [];

// Custom appliance names are typed by the user, so escape them before they go into HTML
function escapeHtml(text)
{
    return String(text).replace(
        /[&<>"']/g,
        char => `&#${char.charCodeAt(0)};`
    );
}

let suggestions = "";

let alerts = "";

let prediction = "";

let optimization = "";

function showFormMessage(message, type)
{
    const messageBox =
    document.getElementById("formMessage");

    if(!messageBox)
        return;

    messageBox.className =
    `form-message ${type || ""}`;

    messageBox.innerText =
    message;
}

function updateTable(name, power, hours, status)
{
    let table =
        document.getElementById("applianceTable");

    let row = table.insertRow(-1);

    row.innerHTML = `
        <td>${name}</td>
        <td>${power} W</td>
        <td>${hours}</td>
        <td>
            <span class="status ${status}">
                ${status.replace("-tag","").toUpperCase()}
            </span>
        </td>
    `;
}

function updateCostBreakdown()
{
    const table =
    document.getElementById("costTable");

    const dailyTotalBox =
    document.getElementById("costDailyTotal");

    const monthlyTotalBox =
    document.getElementById("costMonthlyTotal");

    if(!table)
        return;

    const rate = 8;

    const rows =
    appliances.map(app => {
        const energy =
        (app.power * app.hours) / 1000;

        const dailyCost =
        energy * rate;

        return {
            name: app.displayName || app.name,
            dailyCost: dailyCost,
            monthlyCost: dailyCost * 30
        };
    });

    const dailyTotal =
    rows.reduce((sum, app) => sum + app.dailyCost, 0);

    const monthlyTotal =
    dailyTotal * 30;

    dailyTotalBox.innerText =
    "Rs " + dailyTotal.toFixed(2);

    monthlyTotalBox.innerText =
    "Rs " + monthlyTotal.toFixed(2);

    if(rows.length === 0)
    {
        table.innerHTML = `
        <tr>
            <td colspan="4">Add appliances to see cost details.</td>
        </tr>
        `;
        return;
    }

    table.innerHTML = "";

    rows
    .sort((a, b) => b.dailyCost - a.dailyCost)
    .forEach(app => {
        const share =
        dailyTotal === 0 ? 0 : (app.dailyCost / dailyTotal) * 100;

        table.innerHTML += `
        <tr>
            <td>${app.name}</td>
            <td>Rs ${app.dailyCost.toFixed(2)}</td>
            <td>Rs ${app.monthlyCost.toFixed(2)}</td>
            <td>${share.toFixed(0)}%</td>
        </tr>
        `;
    });
}

function updateTargetsPanel(total)
{
    const panel =
    document.getElementById("targetsPanel");

    if(!panel)
        return;

    const rate = 8;
    const goal = 8;

    if(appliances.length === 0)
    {
        panel.innerHTML = `
        <div class="target-empty">
            Calculate energy to generate personalized targets and cost comparisons.
        </div>
        `;
        return;
    }

    const dailyTotal =
    typeof total === "number"
    ? total
    : appliances.reduce((sum, app) => {
        return sum + ((app.power * app.hours) / 1000);
    }, 0);

    const progress =
    Math.min((dailyTotal / goal) * 100, 100);

    const goalGap =
    dailyTotal - goal;

    const opportunities =
    appliances.map(app => {
        const oneHourEnergy =
        app.power / 1000;

        return {
            name: app.displayName || app.name,
            monthlySavings: oneHourEnergy * rate * 30,
            dailySavings: oneHourEnergy,
            currentHours: Number(app.hours)
        };
    })
    .filter(app => app.currentHours > 1)
    .sort((a, b) => b.monthlySavings - a.monthlySavings)
    .slice(0, 3);

    let statusText =
    "On track";

    if(goalGap > 0)
    {
        statusText =
        `${goalGap.toFixed(2)} kWh/day above target`;
    }

    panel.innerHTML = `
    <div class="goal-card">
        <div class="goal-copy">
            <span>Daily Energy Goal</span>
            <strong>${dailyTotal.toFixed(2)} / ${goal.toFixed(0)} kWh</strong>
            <p>${statusText}</p>
        </div>

        <div class="goal-meter">
            <div style="width:${progress.toFixed(1)}%;"></div>
        </div>
    </div>

    <div class="target-grid">
        <div class="target-card">
            <span>Target Daily Usage</span>
            <strong>${goal.toFixed(0)} kWh</strong>
            <p>Keep daily energy below this mark for a healthier monthly bill.</p>
        </div>

        <div class="target-card">
            <span>Target Monthly Bill</span>
            <strong>Rs ${(goal * rate * 30).toFixed(0)}</strong>
            <p>Based on Rs ${rate}/kWh and the current 8 kWh daily target.</p>
        </div>

        <div class="target-card">
            <span>Current Monthly Bill</span>
            <strong>Rs ${(dailyTotal * rate * 30).toFixed(0)}</strong>
            <p>Estimated from appliances currently added to the dashboard.</p>
        </div>
    </div>
    `;

    if(opportunities.length === 0)
    {
        panel.innerHTML += `
        <div class="target-empty">
            Most appliances are already at one hour or less, so one-hour reduction comparisons are limited.
        </div>
        `;
        return;
    }

    panel.innerHTML += `
    <div class="comparison-list">
        <h3>One-Hour Reduction Comparisons</h3>
    </div>
    `;

    const list =
    panel.querySelector(".comparison-list");

    opportunities.forEach(app => {
        list.innerHTML += `
        <div class="comparison-row">
            <div>
                <strong>${app.name}</strong>
                <span>Reduce daily use by 1 hour</span>
            </div>

            <div>
                <strong>Rs ${app.monthlySavings.toFixed(2)}</strong>
                <span>monthly savings</span>
            </div>
        </div>
        `;
    });
}

function getSelectedAppliance()
{
    const select =
    document.getElementById("name");

    const customName =
    document.getElementById("customName").value.trim();

    const selectedName =
    select.options[select.selectedIndex]
    ? select.options[select.selectedIndex].text
    : "";

    if(select.value === "custom")
    {
        return {
            code: customName.toLowerCase().replace(/\s+/g, ""),
            displayName: escapeHtml(customName)
        };
    }

    return {
        code: select.value,
        displayName: selectedName
    };
}

function toggleCustomAppliance()
{
    const select =
    document.getElementById("name");

    const customField =
    document.getElementById("customApplianceField");

    if(!customField)
        return;

    customField.classList.toggle(
        "visible",
        select.value === "custom"
    );
}

function addAppliance()
{
   const selectedAppliance =
    getSelectedAppliance();

    let name =
    selectedAppliance.code;

    let displayName =
    selectedAppliance.displayName;

    let power =
        document.getElementById("power").value;

    let hours =
        document.getElementById("hours").value;

    if(name === "" ||
       displayName === "" ||
       power === "" ||
       hours === "")
    {
        showFormMessage(
            "Please select an appliance, enter a custom name if needed, and fill both usage fields.",
            "warning"
        );
        return;
    }

    if(power <= 0 ||
       hours <= 0 ||
       hours > 24)
    {
        showFormMessage(
            "Enter valid values: power must be above 0 and daily usage must be between 1 and 24 hours.",
            "error"
        );
        return;
    }

    let energy =
        (power * hours) / 1000;

    // RULE ENGINE

    let status = "";

    if(energy < 2)
    {
        status = "LOW";
    }

    else if(energy < 5)
    {
        status = "MEDIUM";
    }

    else if(energy < 8)
    {
        status = "HIGH";
    }
    else
    {
        status = "CRITICAL";
    }

    // AI RECOMMENDATION ENGINE

if(name === "ac"
   && hours > 5)
{
    suggestions += `
    <p>
    ❄ AI Suggestion:
    Reduce AC usage or increase temperature
    to save energy.
    </p>
    `;
}

if(name.toLowerCase() === "tv"
   && hours > 6)
{
    suggestions += `
    <p>
    📺 AI Suggestion:
    Reduce TV screen time to lower
    electricity consumption.
    </p>
    `;
}

if(name.toLowerCase() === "lights"
   && power > 100)
{
    suggestions += `
    <p>
    💡 AI Suggestion:
    Switch to LED lights for better
    efficiency.
    </p>
    `;
}

if(name.toLowerCase() === "fridge"
   && hours > 20)
{
    suggestions += `
    <p>
    🧊 AI Suggestion:
    Refrigerator usage appears high.
    Check cooling settings.
    </p>
    `;
}

// ANOMALY DETECTION

if(energy > 10)
{
    alerts += `
    <div class="alert high">
    ⚠ AI ALERT:
    Abnormally high energy usage detected
    in ${displayName}
    </div>
    `;
}

    let statusClass = "low-tag";

if(status === "HIGH")
    statusClass = "high-tag";

else if(status === "MEDIUM")
    statusClass = "medium-tag";

else if(status === "CRITICAL")
    statusClass = "high-tag";

    appliances.push({
        name: name,
        displayName: displayName,
        power: power,
        hours: hours
    });

    updateTable(displayName,
                power,
                hours,
                statusClass);

    updateCostBreakdown();
    updateTargetsPanel();

    showFormMessage(
        "Appliance added. Add another one or calculate the energy report.",
        "success"
    );

    
    document.getElementById("power").value = "";
    document.getElementById("hours").value = "";
    document.getElementById("customName").value = "";

}
function updateGraph()
{
    let graph =
    document.getElementById("graphBars");

    graph.innerHTML = "";

    if(appliances.length === 0)
    {
        graph.innerHTML = `
        <div class="usage-empty">
            Add appliances and run analysis to see a usage breakdown.
        </div>
        `;
        return;
    }

    const usage =
    appliances.map(app => {

        let energy =
        (app.power * app.hours) / 1000;

        return {
            name: app.displayName || app.name,
            energy: energy,
            power: app.power,
            hours: app.hours
        };
    });

    usage.sort((a, b) => b.energy - a.energy);

    const total =
    usage.reduce((sum, app) => sum + app.energy, 0);

    const highest =
    usage[0];

    graph.innerHTML = `
    <div class="usage-summary">
        <div>
            <span>Total Daily Usage</span>
            <strong>${total.toFixed(2)} kWh</strong>
        </div>
        <div>
            <span>Biggest Driver</span>
            <strong>${highest.name}</strong>
        </div>
    </div>
    `;

    usage.forEach((app, index) => {

        const share =
        total === 0 ? 0 : (app.energy / total) * 100;

        let status = "Low";
        let statusClass = "low";

        if(app.energy >= 8)
        {
            status = "Critical";
            statusClass = "high";
        }
        else if(app.energy >= 5)
        {
            status = "High";
            statusClass = "high";
        }
        else if(app.energy >= 2)
        {
            status = "Medium";
            statusClass = "medium";
        }

        graph.innerHTML += `

        <div class="usage-row">

            <div class="usage-rank">
                ${index + 1}
            </div>

            <div class="usage-details">
                <div class="usage-line">
                    <strong>${app.name}</strong>
                    <span>${app.energy.toFixed(2)} kWh</span>
                </div>

                <div class="usage-meter">
                    <div style="width:${share.toFixed(1)}%;"></div>
                </div>

                <div class="usage-meta">
                    <span>${share.toFixed(0)}% of daily usage</span>
                    <span>${app.power} W x ${app.hours} hrs</span>
                </div>
            </div>

            <span class="usage-status ${statusClass}">
                ${status}
            </span>

        </div>

        `;
    });
}

function renderAnalyticsAlert(total, highestAppliance)
{
    const alertBox =
    document.getElementById("analyticsAlert");

    if(!alertBox)
        return;

    let level = "low";
    let message =
    "Low usage: appliance usage is efficient.";

    if(total > 10)
    {
        level = "high";
        message =
        `High usage: ${highestAppliance} is driving today's energy consumption.`;
    }
    else if(total > 5)
    {
        level = "medium";
        message =
        "Moderate usage: reduce runtime on high-use appliances to improve efficiency.";
    }

    alertBox.className =
    `alert ${level}`;

    alertBox.innerHTML =
    message;
}

function setAiStatus(status, emoji)
{
    document.getElementById(
    "aiStatus"
    ).innerText = status;

    const statusEmoji =
    document.getElementById("aiStatusEmoji");

    if(statusEmoji)
    {
        statusEmoji.innerText =
        emoji;
    }
}

async function calculateEnergy()
{
    setAiStatus(
        "Running...",
        "🔄"
    );
    showFormMessage(
        "Calculating energy report using appliance usage and state weather context.",
        ""
    );
    if(appliances.length === 0)
    {
        alerts = "";

        prediction = "";

        optimization = "";

        suggestions = "";
        setAiStatus(
            "Waiting for appliances",
            "⚠️"
        );
        showFormMessage(
            "Add at least one appliance before calculating the energy report.",
            "warning"
        );
        return;
    }

    const applianceSuggestions =
    suggestions;

    const applianceAlerts =
    alerts;

    let calculatedSuggestions = "";

    prediction = "";

    optimization = "";

   const city =
document.getElementById("city").value;

const currentTemp =
await getWeather(city);

const weatherDiffs =
await buildWeatherDiffs(city);
if(weatherDiffs.length === 0)
{
    showFormMessage(
        "Unable to fetch weather history for the selected state. Try another state and calculate again.",
        "error"
    );

    setAiStatus(
        "Weather data unavailable",
        "⚠️"
    );
    return;
}

const response =
await fetch(
"/calculate",
{
    method: "POST",

    headers: {
        "Content-Type":
        "application/json"
    },

    body: JSON.stringify({

        appliances:
        appliances,

        currentTemp:
        currentTemp,

        weatherDiffs:
        weatherDiffs

    })
});

    const data = await response.json();

    if(!response.ok)
    {
        showFormMessage(data.error, "error");

        setAiStatus(
            "Calculation failed",
            "⚠️"
        );
        return;
    }

    document.getElementById(
        "outputBox"
    ).innerText = data.result;

    updateGraph();
    updateCostBreakdown();

    // Dashboard updates

    let total = 0;

    let maxEnergy = 0;

    let highestAppliance = "";

    appliances.forEach(app => {

    let energy =
    (app.power * app.hours) / 1000;

    total += energy;

    if(energy > maxEnergy)
    {
        maxEnergy = energy;

        highestAppliance = app.displayName || app.name;
    }

});

    let monthly = total * 30;

    let bill = monthly * 8;

    let efficiency = "--";

    if(total < 5)
        efficiency = "95%";

    else if(total < 10)
        efficiency = "75%";

    else
        efficiency = "50%";

    updateTargetsPanel(total);

    document.getElementById(
"aiAnalytics"
).innerHTML = `

<h3>
AI Consumption Analysis
</h3>

<p>
Total Daily Energy:
${total.toFixed(2)} kWh
</p>

<p>
Highest Consuming Appliance:
${highestAppliance}
</p>

<p>
AI Efficiency Rating:
${efficiency}
</p>
`;

    renderAnalyticsAlert(
        total,
        highestAppliance
    );


// OPTIMIZATION LOGIC

if(total > 15)
{
    optimization = `
    <p>
    ⚡ AI Optimization:
    Your energy usage is very high.
    Reduce heavy appliance usage during
    peak hours.
    </p>
    `;
}
else if(total > 8)
{
    optimization = `
    <p>
    ⚡ AI Optimization:
    Moderate optimization recommended.
    </p>
    `;
}
else
{
    optimization = `
    <p>
    ✅ AI Optimization:
    Energy usage is efficient.
    </p>
    `;
}

    document.getElementById(
        "dailyEnergy"
    ).innerText =
    total.toFixed(2) + " kWh";

    document.getElementById(
        "monthlyEnergy"
    ).innerText =
    monthly.toFixed(2) + " kWh";

    document.getElementById(
        "bill"
    ).innerText =
    "Rs " + bill.toFixed(2);

    document.getElementById(
        "efficiency"
    ).innerText =
    efficiency;

    // SUGGESTIONS

if(total > 10)
{
    calculatedSuggestions += `
    <p>⚠ High energy consumption detected.</p>

    <p>
    Reduce heavy appliance usage to lower
    electricity bills.
    </p>
    `;
}

else if(total > 5)
{
    calculatedSuggestions += `
    <p>🟡 Moderate energy consumption.</p>

    <p>
    You can improve efficiency by reducing
    appliance runtime.
    </p>
    `;
}

else
{
    calculatedSuggestions += `
    <p>🟢 Excellent energy efficiency!</p>

    <p>
    Your daily energy consumption is low.
    Keep it up.
    </p>
    `;
}

appliances.forEach(app => {

    let energy =
    (app.power * app.hours) / 1000;

    if(energy > 5)
    {
        calculatedSuggestions += `
        <p>
        💡 Reduce usage of
        <b>${app.displayName || app.name}</b>
        to save energy.
        </p>
        `;
    }
});
document.getElementById(
"suggestionBox"
).innerHTML =

applianceSuggestions
+
calculatedSuggestions
+
prediction
+
optimization
+
applianceAlerts;

showFormMessage(
    "Energy report generated successfully. Review the report below or open Analytics for deeper insights.",
    "success"
);

setAiStatus(
    "Analysis Complete",
    "✅"
);
}


// TAB SWITCHING

const dashboardTab =
document.getElementById("dashboardTab");

const analyticsTab =
document.getElementById("analyticsTab");

const suggestionsTab =
document.getElementById("suggestionsTab");

const dashboardSection =
document.getElementById("dashboardSection");

const analyticsSection =
document.getElementById("analyticsSection");

const suggestionsSection =
document.getElementById("suggestionsSection");

document.getElementById("name").addEventListener(
    "change",
    toggleCustomAppliance
);

// FUNCTION TO REMOVE ACTIVE CLASS

function removeActiveTabs()
{
    dashboardTab.classList.remove("active");

    analyticsTab.classList.remove("active");

    suggestionsTab.classList.remove("active");
}

// DASHBOARD TAB

dashboardTab.onclick = () => {

    removeActiveTabs();

    dashboardTab.classList.add("active");

    dashboardSection.style.display = "block";

    analyticsSection.style.display = "none";

    suggestionsSection.style.display = "none";

};

// ANALYTICS TAB

analyticsTab.onclick = () => {

    removeActiveTabs();

    analyticsTab.classList.add("active");

    dashboardSection.style.display = "none";

    analyticsSection.style.display = "block";

    suggestionsSection.style.display = "none";

};

// SUGGESTIONS TAB

suggestionsTab.onclick = () => {

    removeActiveTabs();

    suggestionsTab.classList.add("active");

    dashboardSection.style.display = "none";

    analyticsSection.style.display = "none";

    suggestionsSection.style.display = "block";

};
