import {MODULE_ID} from '../constants.mjs';

// Native Foundry ActiveEffects only. Callers supply system-specific effect data.
// This helper never modifies a foreign effect or applies effects on startup.
function validate(actor, key) {
    if (actor?.documentName !== 'Actor' || typeof actor.effects?.values !== 'function') {
        throw new TypeError('An Actor with embedded ActiveEffects is required.');
    }
    if (typeof key !== 'string' || !/^[a-z0-9][a-z0-9._:-]{0,127}$/i.test(key)) {
        throw new TypeError('Invalid automation effect key.');
    }
}

function requireOwner(actor) {
    if (actor.isOwner !== true) throw new Error('Actor ownership is required to change effects.');
}

export function findOwnedEffects(actor, key) {
    validate(actor, key);
    return [...actor.effects.values()].filter(effect => effect.getFlag(MODULE_ID, 'automationKey') === key);
}

export async function createOwnedEffect(actor, key, data) {
    validate(actor, key);
    requireOwner(actor);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new TypeError('Effect data must be an object.');
    const existing = findOwnedEffects(actor, key);
    if (existing.length) return existing[0];
    const {_id, id, flags = {}, ...source} = data;
    if (!flags || typeof flags !== 'object' || Array.isArray(flags)) throw new TypeError('Invalid effect flags.');
    const ownFlags = flags[MODULE_ID] ?? {};
    if (typeof ownFlags !== 'object' || Array.isArray(ownFlags)) throw new TypeError('Invalid module flags.');
    const [created] = await actor.createEmbeddedDocuments('ActiveEffect', [{
        ...source,
        flags: {...flags, [MODULE_ID]: {...ownFlags, automationKey: key}}
    }]);
    if (!created) throw new Error('ActiveEffect creation returned no document.');
    return created;
}

export async function removeOwnedEffects(actor, key) {
    validate(actor, key);
    requireOwner(actor);
    const ids = findOwnedEffects(actor, key).map(effect => effect.id);
    if (ids.some(id => typeof id !== 'string' || !id)) throw new Error('Invalid embedded effect ID.');
    return ids.length ? actor.deleteEmbeddedDocuments('ActiveEffect', ids) : [];
}

export const effects = Object.freeze({find: findOwnedEffects, create: createOwnedEffect, remove: removeOwnedEffects});
