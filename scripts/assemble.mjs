import { execFileSync } from 'node:child_process';
import { access, cp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve(process.argv[2] ?? '.game-source');
const dist = resolve(source, 'dist');
const output = resolve('_site');
const sha = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

await Promise.all(
  [
    'index.html',
    'sw.js',
    'manifest.webmanifest',
    'icons/icon-192.png',
    'assets/ui/brainrot-defense/backgrounds/main-menu-landscape.png',
    'assets/definitive/chaos-dragon-portrait.webp',
  ].map((file) => access(resolve(dist, file))),
);

const worker = await readFile(resolve(dist, 'sw.js'), 'utf8');
if (!worker.includes('const BASE_URL = "/brainrot-defense/";') || worker.includes('/CNAME"')) {
  throw new Error('Build the game for /brainrot-defense/ without the old standalone CNAME.');
}

await cp('site', output, { recursive: true, force: false, errorOnExist: true });
await cp(dist, resolve(output, 'brainrot-defense'), {
  recursive: true,
  force: false,
  errorOnExist: true,
  filter: (path) => !path.endsWith('.map'),
});
await writeFile(resolve(output, '.nojekyll'), '');
await access(resolve(output, 'bignumcalc/index.html'));
await Promise.all(
  ['index.html', 'offline.js', 'malomfalva-menu.webp'].map(file => access(resolve(output, 'lastferry', file))),
);
const calcRelease = JSON.parse(await readFile(resolve(output,'bignumcalc/release.json'),'utf8'));
const ferryRelease = JSON.parse(await readFile(resolve(output, 'lastferry/release.json'), 'utf8'));
await writeFile(resolve(output, 'release.json'), JSON.stringify({
  brainrotDefense: sha, bigNumCalc: calcRelease, lastFerry: ferryRelease,
}) + '\n');
console.log(`Assembled portal with Brainrot Defense ${sha}.`);
