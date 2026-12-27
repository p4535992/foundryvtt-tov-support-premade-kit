import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream, openSync, closeSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, lstat, rename, rm, writeFile, copyFile} from 'node:fs/promises';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {buildAssetCatalog, buildSequencerDatabase} from '../scripts/animations/catalog.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const parent = join(root, 'assets');
const output = join(parent, 'animated-spell-effects');
const lock = JSON.parse(await readFile(join(parent, 'sources.json'), 'utf8'));

function git(cwd, args) {
    return execFileSync('git', ['-C', cwd, ...args], {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024});
}

async function blobHash(path) {
    const stat = await lstat(path);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Not a regular asset: ' + path);
    const hash = createHash('sha1').update('blob ' + stat.size + '\0');
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    return {sha: hash.digest('hex'), size: stat.size};
}

async function writeVerifiedBlob(checkout, sha, dest) {
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid Git blob SHA');
    await mkdir(dirname(dest), {recursive: true});
    const fd = openSync(dest, 'wx');
    try {
        execFileSync('git', ['-C', checkout, 'cat-file', 'blob', sha], {stdio: ['ignore', fd, 'inherit']});
    } finally {
        closeSync(fd);
    }
    const result = await blobHash(dest);
    if (result.sha !== sha) throw new Error('Asset differs from pinned Git blob: ' + dest);
    return result;
}

async function stageSource(spec, download, stage, entries) {
    const expected = {
        cartoon: 'https://github.com/jendave/animated-spell-effects-cartoon',
        classic: 'https://github.com/jackkerouac/animated-spell-effects'
    };
    if (!Object.hasOwn(expected, spec.id) || expected[spec.id] !== spec.repository ||
        !/^[a-f0-9]{40}$/.test(spec.commit)) throw new Error('Unexpected source lock entry');
    const checkout = join(download, spec.id);
    await mkdir(checkout);
    git(checkout, ['init', '--quiet']);
    // Fetch only the pinned commit. No checkout, filters or upstream scripts.
    console.log('Fetching ' + spec.repository + ' at ' + spec.commit);
    execFileSync('git', ['-C', checkout, 'fetch', '--depth=1', '--no-tags', spec.repository + '.git', spec.commit], {stdio: 'inherit'});
    if (git(checkout, ['rev-parse', 'FETCH_HEAD']).trim() !== spec.commit) {
        throw new Error('Unexpected source revision: ' + spec.id);
    }

    const dest = join(stage, spec.id);
    await mkdir(dest);
    for (const file of ['LICENSE', 'README.md', 'CHANGELOG.md']) {
        const sha = git(checkout, ['rev-parse', spec.commit + ':' + file]).trim();
        if (file === 'LICENSE' && sha !== spec.licenseBlob) throw new Error('License changed: ' + spec.id);
        await writeVerifiedBlob(checkout, sha, join(dest, file));
    }
    await writeFile(join(dest, 'SOURCE.json'), JSON.stringify(spec, null, 2) + '\n');

    const records = git(checkout, ['ls-tree', '-r', '-z', spec.commit, '--', 'spell-effects', 'sound-fx']).split('\0').filter(Boolean);
    let videos = 0;
    let audios = 0;
    let bytes = 0;
    for (const record of records) {
        const match = /^100644 blob ([a-f0-9]{40})\t([^\n]+)$/.exec(record);
        if (!match) throw new Error('Unexpected upstream tree entry: ' + record);
        const [, sha, path] = match;
        const isVideo = /^spell-effects\/.+\.webm$/i.test(path);
        const isAudio = spec.id === 'cartoon' && /^sound-fx\/.+\.ogg$/i.test(path);
        if (!isVideo && !isAudio) continue;
        buildAssetCatalog({schemaVersion: 1, entries: [{library: spec.id, path}]});
        const target = resolve(dest, path);
        if (relative(dest, target).startsWith('..' + sep) || target === dest) {
            throw new Error('Unsafe asset destination: ' + path);
        }
        const {size} = await writeVerifiedBlob(checkout, sha, target);
        bytes += size;
        entries.push({library: spec.id, path, sha, size});
        if (isVideo) videos++;
        else audios++;
    }
    if (videos !== spec.videoCount || audios !== spec.audioCount || bytes !== spec.bytes) {
        throw new Error('Asset counts or sizes differ from pinned source: ' + spec.id);
    }
    console.log(spec.id + ': ' + videos + ' WebM, ' + audios + ' OGG, ' + bytes + ' bytes verified.');
}

if (lock.schemaVersion !== 1 || !Array.isArray(lock.sources) ||
    lock.sources.length !== 2 || new Set(lock.sources.map(s => s.id)).size !== 2) {
    throw new Error('Invalid source lock');
}
if (git(root, ['status', '--porcelain=v1', '--untracked-files=all', '--', 'assets/animated-spell-effects']).trim()) {
    throw new Error('Commit or move uncommitted asset changes before importing.');
}
await mkdir(parent, {recursive: true});
const download = await mkdtemp(join(tmpdir(), 'premade-ase-'));
const work = await mkdtemp(join(parent, '.ase-stage-'));
const stage = join(work, 'new');
const backup = join(work, 'backup');
let preserveBackup = false;
try {
    await mkdir(stage);
    const entries = [];
    for (const spec of lock.sources) await stageSource(spec, download, stage, entries);
    entries.sort((a, b) => (a.library + '/' + a.path).localeCompare(b.library + '/' + b.path));
    const index = {schemaVersion: 1, complete: true, sources: lock.sources, entries};
    buildSequencerDatabase(buildAssetCatalog(index));
    await writeFile(join(stage, 'index.json'), JSON.stringify(index, null, 2) + '\n');
    await copyFile(join(root, 'THIRD_PARTY_NOTICES.md'), join(stage, 'THIRD_PARTY_NOTICES.md'));
    let backedUp = false;
    try {
        await rename(output, backup);
        backedUp = true;
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    try {
        await rename(stage, output);
    } catch (error) {
        if (backedUp) {
            try { await rename(backup, output); }
            catch { preserveBackup = true; console.error('Restore your previous assets from ' + backup); }
        }
        throw error;
    }
    console.log('Imported ' + entries.length + ' regular media files. Review, git add and commit them.');
} finally {
    await rm(download, {recursive: true, force: true});
    if (!preserveBackup) await rm(work, {recursive: true, force: true});
}
