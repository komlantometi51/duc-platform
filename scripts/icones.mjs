// Fabrique les icônes PNG et ICO à partir du logo SVG : node scripts/icones.mjs
import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";
const carre = await readFile("public/logo/icone.svg");
const rond = await readFile("src/app/icon.svg");
const png = (svg, t) => sharp(svg, { density: 300 }).resize(t, t).png().toBuffer();
await writeFile("public/icone-192.png", await png(rond, 192));
await writeFile("public/icone-512.png", await png(rond, 512));
await writeFile("src/app/apple-icon.png", await png(carre, 180));
const marge = await sharp({ create: { width: 512, height: 512, channels: 4, background: "#0F172A" } })
  .composite([{ input: await png(carre, 400), gravity: "center" }]).png().toBuffer();
await writeFile("public/icone-masquable-512.png", marge);
const petit = await png(rond, 48);
const tete = Buffer.alloc(22);
tete.writeUInt16LE(1, 2); tete.writeUInt16LE(1, 4); tete.writeUInt8(48, 6); tete.writeUInt8(48, 7);
tete.writeUInt16LE(1, 10); tete.writeUInt16LE(32, 12); tete.writeUInt32LE(petit.length, 14); tete.writeUInt32LE(22, 18);
await writeFile("src/app/favicon.ico", Buffer.concat([tete, petit]));
const logo = await sharp("public/logo/duc-ingenierie-clair.svg", { density: 200 }).resize({ width: 620 }).png().toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#0F172A" } }).composite([{ input: logo, gravity: "center" }]).png({ palette: true }).toFile("src/app/opengraph-image.png");
await writeFile("src/app/opengraph-image.alt.txt", "Logo DUC. Ingénierie");
