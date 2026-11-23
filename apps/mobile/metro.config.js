const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// pnpm monorepo: watch the whole workspace and resolve hoisted deps.
// Hierarchical lookup stays ON: pnpm keeps transitive deps inside
// node_modules/.pnpm/<pkg>/node_modules, which only hierarchical resolution
// reaches (disabling it breaks expo-router's own imports).
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

module.exports = config;
