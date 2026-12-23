"use strict";

// Preloaded (`node --require`) only into the API instance started by `bun run load:test`: points
// the Mailtrap SDK at the local mail sink, so a load test never reaches the real service.
const { createRequire } = require("node:module");
const { dirname, join } = require("node:path");

const sinkUrl = process.env.LOAD_TEST_MAIL_SINK_URL;

if (!sinkUrl) {
  throw new Error("LOAD_TEST_MAIL_SINK_URL must be set to redirect emails.");
}

const apiRequire = createRequire(join(__dirname, "..", "apps", "api", "package.json"));
const packageDir = dirname(apiRequire.resolve("mailtrap/package.json"));
// The SDK has no option for the host; it reads this object when its client module is loaded.
const settings = require(join(packageDir, "dist", "config", "index.js")).default?.CLIENT_SETTINGS;

if (!settings?.TESTING_ENDPOINT) {
  throw new Error("The Mailtrap SDK changed: its sandbox endpoint can no longer be redirected.");
}

settings.TESTING_ENDPOINT = sinkUrl;
settings.SENDING_ENDPOINT = sinkUrl;
settings.BULK_ENDPOINT = sinkUrl;
