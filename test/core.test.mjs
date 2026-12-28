import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MODULE_ID} from '../scripts/constants.mjs';
import {getDependencyStatus, createModuleSettings, registerAnimationHooks} from '../scripts/core/runtime.mjs';
import {effects} from '../scripts/core/effects.mjs';

test('dependency status distinguishes missing, disabled and active packages', () => {
    const modules = new Map([['cat', {active: true, version: '1.0.1'}], ['dae', {active: false}]]);
    assert.deepEqual(getDependencyStatus(['cat', 'dae', 'missing'], modules), {
        cat: {installed: true, active: true, version: '1.0.1'},
        dae: {installed: true, active: false, version: null},
        missing: {installed: false, active: false, version: null}
    });
});

test('settings and logging are module-scoped and debug is off by default', () => {
    const data = new Map(), calls = [];
    const settings = {register: (id, key, spec) => data.set(id + '.' + key, spec),
        get: (id, key) => data.get(id + '.' + key).default};
    const api = createModuleSettings(MODULE_ID, 'KIT', {getGame: () => ({settings}),
        logger: {debug: (...args) => calls.push(args), error: (...args) => calls.push(args)}});
    api.registerSettings();
    const spec = data.get(MODULE_ID + '.debug');
    assert.equal(spec.name, 'KIT.Settings.Debug.Name');
    assert.equal(spec.hint, 'KIT.Settings.Debug.Hint');
    assert.equal(spec.scope, 'client');
    api.debug('hidden');
    assert.equal(calls.length, 0);
    spec.default = true;
    api.debug('visible');
    api.reportError('failure', 'error');
    assert.deepEqual(calls, [[`[${MODULE_ID}]`, 'visible'], [`[${MODULE_ID}] failure`, 'error']]);
});

test('animation hooks are guarded by system and optional module availability', async () => {
    const callbacks = new Map(), calls = [];
    const modules = new Map();
    let supported = false;
    registerAnimationHooks({load: async () => calls.push('load'), registerSequencer: async () => calls.push('register')}, {
        hooks: {once: (name, fn) => callbacks.set(name, fn)}, getModules: () => modules,
        isSupported: () => supported, onReady: () => calls.push('ready')
    });
    await callbacks.get('ready')();
    await callbacks.get('sequencer.ready')();
    assert.deepEqual(calls, []);
    supported = true;
    await callbacks.get('ready')();
    await callbacks.get('sequencer.ready')();
    assert.deepEqual(calls, ['load', 'ready']);
    modules.set('sequencer', {active: true});
    await callbacks.get('sequencer.ready')();
    assert.deepEqual(calls, ['load', 'ready', 'register']);
});

function mockActor(isOwner = true) {
    const docs = new Map(), calls = [];
    const make = (id, data) => ({id, getFlag: (scope, key) => data.flags?.[scope]?.[key]});
    docs.set('foreign', make('foreign', {flags: {other: {automationKey: 'example'}}}));
    const actor = {documentName: 'Actor', isOwner, effects: docs,
        async createEmbeddedDocuments(type, [data]) {
            calls.push(['create', type, data]);
            const effect = make('owned', data);
            docs.set(effect.id, effect);
            return [effect];
        },
        async deleteEmbeddedDocuments(type, ids) {
            calls.push(['delete', type, ids]);
            const removed = ids.map(id => docs.get(id));
            ids.forEach(id => docs.delete(id));
            return removed;
        }};
    return {actor, docs, calls};
}

test('owned effects are namespaced, sequentially idempotent and do not touch foreign effects', async () => {
    const {actor, docs, calls} = mockActor();
    const data = {_id: 'foreign', name: 'Example', flags: {dae: {test: true}}};
    assert.deepEqual(effects.find(actor, 'example'), []);
    const first = await effects.create(actor, 'example', data);
    assert.equal(first.id, 'owned');
    assert.equal(await effects.create(actor, 'example', data), first);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][2]._id, undefined);
    assert.equal(calls[0][2].flags[MODULE_ID].automationKey, 'example');
    assert.deepEqual(calls[0][2].flags.dae, {test: true});
    assert.deepEqual(data.flags, {dae: {test: true}});
    await effects.remove(actor, 'example');
    assert.deepEqual(calls[1], ['delete', 'ActiveEffect', ['owned']]);
    assert.equal(docs.has('foreign'), true);
    assert.deepEqual(await effects.remove(actor, 'example'), []);
    assert.equal(calls.length, 2);
});

test('effects reject invalid keys, non-actors and unauthorized writes', async () => {
    const {actor, calls} = mockActor(false);
    assert.throws(() => effects.find(actor, '../bad'), /Invalid/);
    assert.throws(() => effects.find({}, 'valid'), /Actor/);
    await assert.rejects(effects.create(actor, 'valid', {}), /ownership/);
    await assert.rejects(effects.remove(actor, 'valid'), /ownership/);
    assert.deepEqual(calls, []);
});
