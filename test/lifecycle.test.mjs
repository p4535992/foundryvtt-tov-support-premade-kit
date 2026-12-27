import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MODULE_ID, MODULE_TITLE, SYSTEM_ID} from '../scripts/constants.mjs';
import {getOptionalModuleStatus} from '../scripts/integrations/optional.mjs';

const manifest = JSON.parse(readFileSync(new URL('../module.json', import.meta.url), 'utf8'));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const index = JSON.parse(readFileSync(new URL('../assets/animated-spell-effects/index.json', import.meta.url), 'utf8'));

test('Black Flag is the only supported system and there are no required module dependencies', () => {
    assert.equal(MODULE_ID, 'tov-support-premade-kit');
    assert.equal(manifest.id, MODULE_ID);
    assert.equal(manifest.title, MODULE_TITLE);
    assert.equal(pkg.name, MODULE_ID);
    assert.equal(SYSTEM_ID, 'black-flag');
    assert.deepEqual(manifest.relationships.systems, [{id: SYSTEM_ID, type: 'system'}]);
    assert.deepEqual(manifest.relationships.requires, []);
    assert.deepEqual(manifest.relationships.recommends.map(m => m.id), ['sequencer', 'tokenmagic']);
});

test('missing optional media modules are nonfatal', () => {
    const status = getOptionalModuleStatus(new Map());
    for (const entry of Object.values(status)) assert.deepEqual(entry, {installed: false, active: false, modules: []});
});

test('module initializes using only Black Flag and local assets', async () => {
    const hooks = new Map();
    const settings = new Map();
    const ownModule = {active: true};
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.Hooks = {once: (name, fn) => hooks.set(name, fn)};
    globalThis.game = {
        system: {id: SYSTEM_ID, version: 'test'},
        modules: new Map([[MODULE_ID, ownModule], ['sequencer', {active: true}]]),
        settings: {
            register: (id, name, data) => settings.set(id + '.' + name, data.default),
            get: (id, name) => settings.get(id + '.' + name)
        }
    };
    globalThis.fetch = async url => {
        assert.match(String(url), /\/assets\/animated-spell-effects\/index\.json$/);
        return {ok: true, json: async () => index};
    };
    globalThis.Sequencer = {Database: {registerEntries: (...args) => calls.push(args)}};
    try {
        await import('../scripts/module.mjs');
        hooks.get('init')();
        await hooks.get('ready')();
        await hooks.get('sequencer.ready')();
        assert.equal(ownModule.api.getStatus().system.supported, true);
        assert.equal(ownModule.api.getStatus().automationCount, 0);
        assert.equal(ownModule.api.getStatus().animations.complete, index.complete);
        assert.equal((await ownModule.api.getAnimationAssets()).length, index.entries.length);
        assert.equal(calls.length, 1);
        assert.equal(calls[0][0], MODULE_ID + '-ase');
        assert.equal(settings.get(MODULE_ID + '.debug'), false);
    } finally {
        globalThis.fetch = originalFetch;
        delete globalThis.Hooks;
        delete globalThis.game;
        delete globalThis.Sequencer;
    }
});
