const { copyFileSync } = require("node:fs");
for (const [name, source] of Object.entries(require("./assets.json"))) {
  copyFileSync("node_modules/" + source, "public/" + name);
}
