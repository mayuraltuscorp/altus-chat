const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// This machine has very little free RAM; Metro's default worker count
// (cpus - 1) spawns enough parallel transform workers to OOM-crash during
// an Android bundle build. One worker is slower but survives.
config.maxWorkers = 1;

module.exports = config;
