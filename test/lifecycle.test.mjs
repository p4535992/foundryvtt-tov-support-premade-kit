import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MODULE_ID, MODULE_TITLE, SYSTEM_ID, REQUIRED_MODULE_IDS} from '../scripts/constants.mjs';
import {getOptionalModuleStatus} from '../scripts/integrations/optional.mjs';

const manifest = JSON.parse(readFileSync(new URL('../module.json', import.meta.url), 'utf8'));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const index = JSON.parse(readFileSync(new URL('../assets/animated-spell-effects/index.json', import.meta.url), 'utf8'));

test('Black Flag is the only supported system and there are no required module dependencies', () => {
    assert.equal(MODULE_ID, 'support-premade-kit-tov');
    assert.equal(manifest.id, MODULE_ID);
    assert.equal(manifest.title, MODULE_TITLE);
    assert.equal(pkg.name, MODULE_ID);
    assert.equal(SYSTEM_ID, 'black-flag');
    assert.deepEqual(manifest.relationships.systems, [{id: SYSTEM_ID, type: 'system'}]);
    assert.deepEqual(REQUIRED_MODULE_IDS, []);
    assert.deepEqual(manifest.relationships.requires.map(mod => mod.id), REQUIRED_MODULE_IDS);
    assert.deepEqual(manifest.relationships.recommends.map(m => m.id), ['sequencer', 'tokenmagic', 'dfreds-convenient-effects', 'JB2A_DnD5e', 'boss-loot-assets-free']);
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
        assert.deepEqual(ownModule.api.getStatus().requiredModules, {});
        assert.equal(typeof ownModule.api.effects.create, 'function');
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

test('DFreds Convenient Effects is optional and its status uses the exact module ID', () => {
    const id = 'dfreds-convenient-effects';
    assert.ok(manifest.relationships.recommends.some(mod => mod.id === id));
    assert.ok(!manifest.relationships.requires.some(mod => mod.id === id));
    assert.deepEqual(getOptionalModuleStatus(new Map()).dfredsConvenientEffects,
        {installed: false, active: false, modules: []});
    for (const active of [false, true]) {
        const modules = new Map([[id, {active, version: '9.3.5'}]]);
        assert.deepEqual(getOptionalModuleStatus(modules).dfredsConvenientEffects,
            {installed: true, active, modules: [{id, active, version: '9.3.5'}]});
    }
});
