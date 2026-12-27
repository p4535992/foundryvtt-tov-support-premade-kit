import {ANIMATION_NAMESPACE, buildAssetCatalog, buildSequencerDatabase} from './catalog.mjs';

async function readLocalIndex() {
    // Only read the staged, same-origin module data. Never contact upstream at runtime.
    const response = await fetch(new URL('../../assets/animated-spell-effects/index.json', import.meta.url));
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Animation index HTTP ' + response.status);
    return response.json();
}

export function createAnimationLibrary({
    readIndex = readLocalIndex,
    getSequencer = () => globalThis.Sequencer
} = {}) {
    let entries = [];
    let state = 'pending';
    let registration = 'pending';
    let error = null;
    let complete = false;
    let loadPromise;
    let registerPromise;

    function load() {
        return loadPromise ??= (async () => {
            try {
                const data = await readIndex();
                if (data === null) {
                    state = 'not-prepared';
                } else {
                    entries = buildAssetCatalog(data);
                    complete = data.complete === true;
                    state = 'ready';
                }
            } catch (cause) {
                state = 'error';
                error = String(cause?.message ?? cause);
            }
            return entries;
        })();
    }

    async function getAssets() {
        return [...await load()];
    }

    async function getAssetPath(key) {
        return (await load()).find(asset => asset.key === key)?.path ?? null;
    }

    function registerSequencer() {
        return registerPromise ??= (async () => {
            try {
                const assets = await load();
                if (state === 'error') {
                    registration = 'error';
                    return false;
                }
                if (!assets.some(asset => asset.type === 'video')) {
                    registration = 'no-assets';
                    return false;
                }
                const database = getSequencer()?.Database;
                if (typeof database?.registerEntries !== 'function') {
                    registration = 'unavailable';
                    return false;
                }
                await database.registerEntries(ANIMATION_NAMESPACE, buildSequencerDatabase(assets));
                registration = 'registered';
                return true;
            } catch (cause) {
                registration = 'error';
                error = String(cause?.message ?? cause);
                return false;
            }
        })();
    }

    function getStatus() {
        return {
            state, registration, error, complete, namespace: ANIMATION_NAMESPACE,
            videoCount: entries.filter(asset => asset.type === 'video').length,
            audioCount: entries.filter(asset => asset.type === 'audio').length
        };
    }

    return Object.freeze({load, getAssets, getAssetPath, registerSequencer, getStatus});
}
