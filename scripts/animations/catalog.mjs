import {MODULE_ID} from '../constants.mjs';

export const ANIMATION_NAMESPACE = MODULE_ID + '-ase';
export const ASSET_ROOT = 'modules/' + MODULE_ID + '/assets/animated-spell-effects';
const LIBRARIES = new Set(['cartoon', 'classic']);

function slug(part) {
    const key = part.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
    if (!key || ['constructor', 'prototype', '__proto__'].includes(key)) {
        throw new Error('Invalid animation key component: ' + part);
    }
    return key;
}

export function buildAssetCatalog(data) {
    if (data?.schemaVersion !== 1 || !Array.isArray(data.entries)) {
        throw new Error('Invalid animation asset index.');
    }
    const keys = new Set();
    return Object.freeze(data.entries.map(({library, path}) => {
        if (!LIBRARIES.has(library) || typeof path !== 'string' || /[?#%\\\x00-\x1f]/.test(path)) {
            throw new Error('Invalid animation asset path.');
        }
        const parts = path.split('/');
        const match = /\.(webm|ogg)$/i.exec(path);
        if (!match || parts.length < 2 || parts.some(p => !p || p === '.' || p === '..') ||
            (match[1].toLowerCase() === 'webm' ? parts[0] !== 'spell-effects' :
                parts[0] !== 'sound-fx' || library !== 'cartoon')) {
            throw new Error('Unsupported animation asset: ' + path);
        }
        const type = match[1].toLowerCase() === 'webm' ? 'video' : 'audio';
        const key = [library, ...path.slice(0, -match[0].length).split('/').map(slug)].join('.');
        if (keys.has(key)) throw new Error('Duplicate animation key: ' + key);
        keys.add(key);
        return Object.freeze({
            library, type, key, relativePath: path,
            path: ASSET_ROOT + '/' + library + '/' + parts.map(encodeURIComponent).join('/')
        });
    }));
}

export function buildSequencerDatabase(entries) {
    const database = {};
    for (const asset of entries) {
        if (asset.type !== 'video') continue;
        const parts = asset.key.split('.');
        let branch = database;
        for (const part of parts.slice(0, -1)) {
            if (typeof branch[part] === 'string') throw new Error('Animation key prefix collision.');
            branch = branch[part] ??= {};
        }
        const leaf = parts.at(-1);
        if (Object.hasOwn(branch, leaf)) throw new Error('Animation key collision.');
        branch[leaf] = asset.path;
    }
    return database;
}
