const express = require("express");

const app = express();

const PORT = process.env.PORT || 3000;
const APP_POOL = process.env.APP_POOL || "blue";
const RELEASE_ID = process.env.RELEASE_ID || "release-001";
const VERSION = process.env.VERSION || "1.0.0";

let chaosMode = "none";

// Middleware - Add required HNG response headers
app.use((req, res, next) => {
    res.setHeader("X-App-Pool", APP_POOL);
    res.setHeader("X-Release-Id", RELEASE_ID);
    next();
});

// Home
app.get("/", (req, res) => {
    res.send(`Hello from ${APP_POOL} deployment!`);
});

// Version
app.get("/version", async (req, res) => {

    if (chaosMode === "timeout") {
        await new Promise(resolve => setTimeout(resolve, 15000));
    }

    if (chaosMode === "error") {
        return res.status(500).json({
            status: "unhealthy"
        });
    }

    res.json({
        version: VERSION,
        release: RELEASE_ID,
        pool: APP_POOL,
        status: "running"
    });

});

// Health Check
app.get("/healthz", async (req, res) => {

    if (chaosMode === "timeout") {
        await new Promise(resolve => setTimeout(resolve, 15000));
    }

    if (chaosMode === "error") {
        return res.status(500).json({
            status: "unhealthy"
        });
    }

    res.json({
        status: "healthy"
    });

});

// Enable Chaos
app.post("/chaos/start", (req, res) => {

    const mode = req.query.mode || "error";

    if (!["error", "timeout"].includes(mode)) {
        return res.status(400).json({
            message: "Invalid chaos mode"
        });
    }

    chaosMode = mode;

    res.json({
        message: "Chaos enabled",
        mode: chaosMode
    });

});

// Disable Chaos
app.post("/chaos/stop", (req, res) => {

    chaosMode = "none";

    res.json({
        message: "Chaos disabled"
    });

});

app.listen(PORT, () => {
    console.log(`Pool ${APP_POOL} running on port ${PORT}`);
});