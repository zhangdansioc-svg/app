import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const wwwDir = path.join(rootDir, 'www');
const resourcesDir = path.join(rootDir, 'resources');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);
const ROOT_FILES = ['index.html', 'styles.css', 'manifest.json', 'sw.js'];

let copiedFiles = 0;
let copiedBytes = 0;

function copyFileChecked(src, dest) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required source file: ${src}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  copiedFiles += 1;
  copiedBytes += fs.statSync(dest).size;
}

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });

for (const file of ROOT_FILES) {
  copyFileChecked(path.join(rootDir, file), path.join(wwwDir, file));
}

const jsSrcDir = path.join(rootDir, 'js');
const jsDestDir = path.join(wwwDir, 'js');
fs.mkdirSync(jsDestDir, { recursive: true });
for (const entry of fs.readdirSync(jsSrcDir, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.js')) {
    copyFileChecked(path.join(jsSrcDir, entry.name), path.join(jsDestDir, entry.name));
  }
}

copyFileChecked(
  path.join(rootDir, 'assets', 'icon.svg'),
  path.join(wwwDir, 'assets', 'icon.svg')
);

const petsSrcDir = path.join(rootDir, 'assets', 'pets');
const petsDestDir = path.join(wwwDir, 'assets', 'pets');
fs.mkdirSync(petsDestDir, { recursive: true });
let petImagesCopied = 0;

for (const entry of fs.readdirSync(petsSrcDir, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const ext = path.extname(entry.name).toLowerCase();
  if (!IMAGE_EXTS.has(ext)) continue;
  copyFileChecked(path.join(petsSrcDir, entry.name), path.join(petsDestDir, entry.name));
  petImagesCopied += 1;
}

if (!fs.existsSync(path.join(wwwDir, 'index.html'))) {
  throw new Error('Verification failed: www/index.html was not created.');
}

if (petImagesCopied < 48) {
  throw new Error(
    `Verification failed: expected at least 48 pet images, but copied ${petImagesCopied}.`
  );
}

fs.mkdirSync(resourcesDir, { recursive: true });
const iconSrc = path.join(petsSrcDir, 'Lv2_baby_dino_plush.png');
const iconDest = path.join(resourcesDir, 'icon.png');
if (!fs.existsSync(iconSrc)) {
  throw new Error(`Missing app icon source: ${iconSrc}`);
}
fs.copyFileSync(iconSrc, iconDest);

const totalMb = (copiedBytes / (1024 * 1024)).toFixed(2);
console.log(
  `Prepared www/ with ${copiedFiles} files (${petImagesCopied} pet images), total ${totalMb} MB. Copied resources/icon.png.`
);
