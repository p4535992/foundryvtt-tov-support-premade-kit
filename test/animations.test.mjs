import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ANIMATION_NAMESPACE, buildAssetCatalog, buildSequencerDatabase} from '../scripts/animations/catalog.mjs';
import {createAnimationLibrary} from '../scripts/animations/library.mjs';

const fixture = {schemaVersion: 1, entries: [
    {library: 'cartoon', path: 'spell-effects/cartoon/air/air_blast_CIRCLE_01.webm'},
    {library: 'classic', path: 'spell-effects/air/air_gust_CIRCLE_01.webm'},
    {library: 'cartoon', path: 'sound-fx/fire/fire one.ogg'}
]};

test('both collections retain separate namespaced media paths', () => {
    const assets = buildAssetCatalog(fixture);
    assert.deepEqual(assets.map(a => a.type), ['video', 'video', 'audio']);
    assert.equal(assets[0].key, 'cartoon.spell-effects.cartoon.air.air_blast_circle_01');
    assert.equal(assets[1].key, 'classic.spell-effects.air.air_gust_circle_01');
    assert.match(assets[2].path, /fire%20one\.ogg$/);
    const db = buildSequencerDatabase(assets);
    assert.equal(db.cartoon['spell-effects'].cartoon.air.air_blast_circle_01, assets[0].path);
    assert.equal(db.classic['spell-effects'].air.air_gust_circle_01, assets[1].path);
    assert.equal(db.cartoon['sound-fx'], undefined);
});

test('invalid paths, traversal, reserved keys and key collisions are rejected', () => {
    for (const path of ['../foo.webm', 'spell-effects/../foo.webm', 'spell-effects/foo%2fbar.webm',
        'spell-effects/constructor/x.webm', 'spell-effects/x.js', 'spell-effects/x\\y.webm']) {
        assert.throws(() => buildAssetCatalog({schemaVersion: 1, entries: [{library: 'classic', path}]}));
    }
    assert.throws(() => buildAssetCatalog({schemaVersion: 1, entries: [
        {library: 'classic', path: 'spell-effects/Foo.webm'},
        {library: 'classic', path: 'spell-effects/foo.webm'}
    ]}), /Duplicate/);
});

test('Sequencer registration uses a dedicated namespace and runs only once', async () => {
    const calls = [];
    const library = createAnimationLibrary({readIndex: async () => fixture,
        getSequencer: () => ({Database: {registerEntries: (...args) => calls.push(args)}})});
    assert.equal(await library.registerSequencer(), true);
    assert.equal(await library.registerSequencer(), true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], ANIMATION_NAMESPACE);
    assert.equal(library.getStatus().videoCount, 2);
    assert.equal(library.getStatus().audioCount, 1);
    const assets = await library.getAssets();
    assert.equal(await library.getAssetPath(assets[0].key), assets[0].path);
    assert.equal(await library.getAssetPath('unknown'), null);
});

test('unprepared media and missing Sequencer are nonfatal', async () => {
    const missing = createAnimationLibrary({readIndex: async () => null});
    assert.deepEqual(await missing.getAssets(), []);
    assert.equal(await missing.registerSequencer(), false);
    assert.equal(missing.getStatus().state, 'not-prepared');
    const withoutSequencer = createAnimationLibrary({readIndex: async () => fixture, getSequencer: () => undefined});
    assert.equal(await withoutSequencer.registerSequencer(), false);
    assert.equal(withoutSequencer.getStatus().registration, 'unavailable');
});

test('invalid index does not register any assets', async () => {
    const library = createAnimationLibrary({readIndex: async () => ({schemaVersion: 99}),
        getSequencer: () => assert.fail('Unexpected Sequencer access')});
    assert.equal(await library.registerSequencer(), false);
    assert.equal(library.getStatus().state, 'error');
});
