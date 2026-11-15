"use strict";

// Dashboard script - pulls metrics from the Go backend and fills in the page.
// Written for the nginx load balancing lab, so the "web server" field matters.

// By default we hit /api/metrics (nginx proxies it to the backend).
// If the page is opened from some other machine you can override it,
// e.g. index.html?api=http://192.168.1.10:5000/metrics
const params = new URLSearchParams(window.location.search);
const API_URL = params.get("api") || "/api/metrics";

// 30s is enough, the numbers don't change that fast anyway
const REFRESH_MS = 30000;

// ---- grab elements ----
// doing this once at the top so we don't query the DOM on every refresh

// server info
const hostnameEl = document.getElementById("hostname");
const osEl = document.getElementById("operating-system");
const archEl = document.getElementById("architecture");
const webServerEl = document.getElementById("web-server");

// cpu
const cpuLoad1El = document.getElementById("cpu-load-1");
const cpuLoad5El = document.getElementById("cpu-load-5");
const cpuLoad15El = document.getElementById("cpu-load-15");
const cpuCoresEl = document.getElementById("cpu-cores");

// memory
const memUsageEl = document.getElementById("memory-usage");
const memBarEl = document.getElementById("memory-bar");
const memProgressEl = document.getElementById("memory-progress");
const memDescEl = document.getElementById("memory-description");
const memTotalEl = document.getElementById("memory-total");
const memAvailableEl = document.getElementById("memory-available");
const appMemEl = document.getElementById("application-memory");

const uptimeEl = document.getElementById("system-uptime");
const clientIpEl = document.getElementById("client-ip");

// status stuff + refresh button
const connStatusEl = document.getElementById("connection-status");
const statusDotEl = document.getElementById("status-indicator");
const refreshBtn = document.getElementById("refresh-button");
const errorEl = document.getElementById("error-message");
const lastUpdatedEl = document.getElementById("last-updated");
const footerStatusEl = document.getElementById("footer-status");

// lucide comes from a CDN, if it fails to load the page should still work
// (just without icons), so check before calling it
if (typeof lucide !== "undefined") {
    lucide.createIcons();
}

// ---- cpu chart ----

// keep the last 20 readings. at 30s per refresh that's about 10 minutes
const MAX_POINTS = 20;
const cpuHistory = [];
let cpuChart = null;

function initCpuChart() {
    const canvas = document.getElementById("cpu-chart");

    // no canvas or Chart.js didn't load -> skip the chart, rest still works
    if (!canvas || typeof Chart === "undefined") return;

    cpuChart = new Chart(canvas.getContext("2d"), {
        type: "line",
        data: {
            labels: Array(MAX_POINTS).fill(""),
            // start with all nulls so the chart is empty until real data comes in
            datasets: [{
                data: Array(MAX_POINTS).fill(null),
                borderColor: "#3b82f6",
                borderWidth: 2,
                backgroundColor: "rgba(59, 130, 246, 0.12)",
                fill: true,
                tension: 0.4, // smooth the line a bit
                pointRadius: 0,
                pointHoverRadius: 3,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 400 },
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: {
                x: { display: false },
                // load average is usually small, so 2 as a soft max keeps the line readable
                y: { display: false, min: 0, suggestedMax: 2 },
            },
        },
    });
}

function updateCpuChart(value) {
    if (!cpuChart) return;

    cpuHistory.push(value);

    // drop the oldest reading once we're over the limit
    if (cpuHistory.length > MAX_POINTS) cpuHistory.shift();

    // pad the left side with nulls so new points slide in from the right
    // instead of the chart stretching while history is still short
    const padded = [
        ...Array(MAX_POINTS - cpuHistory.length).fill(null),
        ...cpuHistory,
    ];

    cpuChart.data.datasets[0].data = padded;
    cpuChart.update("none"); // "none" = no animation, looked jumpy otherwise
}

// ---- helpers ----

// backend sends uptime in seconds, turn it into something readable
function formatUptime(totalSeconds) {
    const s = Math.floor(totalSeconds);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${d}d ${h}h ${m}m`;
}

// green is fine, orange is "keep an eye on it", red is "something's wrong"
function memoryBarColor(percent) {
    if (percent > 85) return "#ef4444";
    if (percent > 60) return "#f59e0b";
    return "#10b981";
}

// ---- main fetch ----

async function loadMetrics() {
    // reset the UI first so the user sees something is happening
    connStatusEl.textContent = "Connecting...";
    statusDotEl.classList.remove("online", "offline");
    errorEl.hidden = true;
    refreshBtn.disabled = true; // stops people spamming it while a request is running

    try {
        const response = await fetch(API_URL);

        // fetch doesn't throw on 404/500, so check it ourselves
        if (!response.ok) {
            throw new Error(`Backend returned HTTP ${response.status}`);
        }

        const data = await response.json();

        // server
        hostnameEl.textContent = data.server.hostname;
        osEl.textContent = data.server.os;
        archEl.textContent = data.server.architecture;

        // nginx adds the X-Web-Server header (set up later in the lab).
        // this is how we can tell which backend answered when load balancing.
        // until it's configured just show a fallback
        webServerEl.textContent = response.headers.get("X-Web-Server") || "Not configured";

        // cpu
        const load1 = Number(data.cpu.loadAverage1);
        cpuLoad1El.textContent = load1.toFixed(2);
        cpuLoad5El.textContent = Number(data.cpu.loadAverage5).toFixed(2);
        cpuLoad15El.textContent = Number(data.cpu.loadAverage15).toFixed(2);
        cpuCoresEl.textContent = data.cpu.cores;
        updateCpuChart(load1);

        // memory
        const memUsage = Number(data.memory.usagePercent);

        // clamp to 0-100 so a weird value from the backend can't break the bar
        const clamped = Math.max(0, Math.min(100, memUsage));

        memUsageEl.textContent = `${memUsage.toFixed(1)}%`;
        memBarEl.style.width = `${clamped}%`;
        memBarEl.style.background = memoryBarColor(clamped);
        memProgressEl.setAttribute("aria-valuenow", clamped); // for screen readers

        memDescEl.textContent = `${data.memory.systemAvailableMB} MB available`;
        memTotalEl.textContent = `${data.memory.systemTotalMB} MB`;
        memAvailableEl.textContent = `${data.memory.systemAvailableMB} MB`;
        appMemEl.textContent = `${data.memory.appUsedMB} MB`;

        // uptime + client ip
        uptimeEl.textContent = formatUptime(data.server.uptimeSeconds);
        clientIpEl.textContent = data.clientIP;

        // got here without errors, so mark as connected
        connStatusEl.textContent = "Backend connected";
        statusDotEl.classList.add("online");
        lastUpdatedEl.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;
        footerStatusEl.textContent = "Metrics loaded successfully";

    } catch (err) {
        // network down, backend crashed, bad JSON... all end up here
        connStatusEl.textContent = "Backend unavailable";
        statusDotEl.classList.add("offline");

        errorEl.textContent = `Could not load metrics: ${err.message}`;
        errorEl.hidden = false;
        footerStatusEl.textContent = "Unable to retrieve metrics";

        console.error("Failed to load metrics:", err);

    } finally {
        // runs whether it worked or not, so the button never stays stuck disabled
        refreshBtn.disabled = false;
    }
}

refreshBtn.addEventListener("click", loadMetrics);

// run once on page load, then keep refreshing in the background
// TODO: maybe pause the timer when the tab is hidden?
initCpuChart();
loadMetrics();
setInterval(loadMetrics, REFRESH_MS);