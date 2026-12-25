const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs'), path = require('path');

/** Without this the widget lays itself out from left to right. Must stand before expo-widgets in app.json, so that it runs after it. */
module.exports = (config) => withDangerousMod(config, ['ios', (c) => {
  const file = path.join(c.modRequest.platformProjectRoot, 'ExpoWidgetsTarget', 'Info.plist'), text = fs.readFileSync(file, 'utf8');
  if (!text.includes('CFBundleLocalizations')) {
    const clean = text.replace(/\s*<key>CFBundleDevelopmentRegion<\/key>\s*<string>[^<]*<\/string>/, ''), at = clean.indexOf('<dict>') + 6;
    fs.writeFileSync(file, `${clean.slice(0, at)}\n  <key>CFBundleDevelopmentRegion</key>\n  <string>he</string>\n  <key>CFBundleLocalizations</key>\n  <array>\n    <string>he</string>\n  </array>${clean.slice(at)}`);
  }
  return c;
}]);
