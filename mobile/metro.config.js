const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The parser and task rules are shared with the web app, one folder up.
const shared = path.resolve(__dirname, "../lib");
config.watchFolders = [...(config.watchFolders ?? []), shared];

// Packages imported by those shared files must come from this app's node_modules,
// not the web app's, so the phone bundle never gets a second copy of anything.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isPackage = !moduleName.startsWith(".") && !path.isAbsolute(moduleName);
  if (isPackage && context.originModulePath.startsWith(shared + path.sep)) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(__dirname, "index.ts") },
      moduleName,
      platform,
    );
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
