// Fix a text rendering error in pptx-browser 4.1.5 after npm install.
// The library reads defRPr before declaring it, causing text shapes to be skipped.
const fs = require("node:fs");
const path = require("node:path");

const file = path.join(__dirname, "..", "node_modules", "pptx-browser", "src", "render.js");
const source = fs.readFileSync(file, "utf8");
const declaration = "    const defRPr = g1(pPr, 'defRPr');";
const bullet = "    const bullet = pPr ? parseBullet(pPr, defRPr, themeColors, themeData) : null;";
const declarationIndex = source.indexOf(declaration);
const bulletIndex = source.indexOf(bullet);

if (declarationIndex < 0 || bulletIndex < 0) {
  throw new Error("Unexpected pptx-browser source. Check the renderer patch before continuing.");
}

if (declarationIndex > bulletIndex) {
  const patched = source.replace(declaration, "").replace(bullet, `${declaration}\n${bullet}`);
  fs.writeFileSync(file, patched);
}
