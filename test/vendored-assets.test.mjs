import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, lstatSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildAssetCatalog, buildSequencerDatabase} from '../scripts/animations/catalog.mjs';

const root = fileURLToPath(new URL('../assets/animated-spell-effects/', import.meta.url));
const index = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
const lock = JSON.parse(readFileSync(new URL('../assets/sources.json', import.meta.url), 'utf8'));

function files(dir) {
    return readdirSync(dir, {withFileTypes: true}).flatMap(item => {
        const path = join(dir, item.name);
        return item.isDirectory() ? files(path) : [path];
    });
}

test('every indexed asset is a regular original Git blob of the recorded size', () => {
    assert.ok(index.entries.length > 0);
    buildSequencerDatabase(buildAssetCatalog(index));
    const present = files(root).filter(path => /\.(webm|ogg)$/i.test(path))
        .map(path => relative(root, path).replace(/\\/g, '/')).sort();
    assert.deepEqual(present, index.entries.map(entry => entry.library + '/' + entry.path).sort());
    for (const {library, path, sha, size} of index.entries) {
        const name = join(root, library, path);
        assert.ok(lstatSync(name).isFile());
        const bytes = readFileSync(name);
        assert.equal(bytes.length, size);
        assert.equal(createHash('sha1').update('blob ' + size + '\0').update(bytes).digest('hex'), sha);
    }
});

test('the index declares the actual completeness of the pinned collections', () => {
    assert.deepEqual(index.sources, lock.sources);
    let complete = true;
    for (const source of lock.sources) {
        const entries = index.entries.filter(entry => entry.library === source.id);
        const videoCount = entries.filter(entry => entry.path.endsWith('.webm')).length;
        const audioCount = entries.filter(entry => entry.path.endsWith('.ogg')).length;
        const bytes = entries.reduce((sum, entry) => sum + entry.size, 0);
        assert.ok(videoCount <= source.videoCount && audioCount <= source.audioCount && bytes <= source.bytes);
        if (videoCount !== source.videoCount || audioCount !== source.audioCount || bytes !== source.bytes) complete = false;
        const license = readFileSync(join(root, source.id, 'LICENSE'));
        assert.equal(createHash('sha1').update('blob ' + license.length + '\0').update(license).digest('hex'), source.licenseBlob);
    }
    assert.equal(index.complete, complete);
});
