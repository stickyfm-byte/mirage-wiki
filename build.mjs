// Rebuilds every page from wiki.json: node build.mjs   (the editor does the same thing when you publish)
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {dirname} from "node:path";
import {createRequire} from "node:module";
const Wiki=createRequire(import.meta.url)("./assets/render.js");
const data=JSON.parse(readFileSync("wiki.json","utf8")),files=Wiki.buildAll(data);
for(const [p,c] of Object.entries(files)){mkdirSync(dirname(p),{recursive:true});writeFileSync(p,c)}
const bad=Wiki.problems(data);bad.forEach(b=>console.log(b.id,b.text));
console.log(Object.keys(files).length+" files built, "+bad.length+" broken links");
