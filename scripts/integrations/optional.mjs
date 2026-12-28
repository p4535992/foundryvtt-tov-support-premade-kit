// Optional Foundry media and effect tools. Presence does not imply compatibility
// with Black Flag, and no integration executes another module's API.
export const OPTIONAL_MODULES = Object.freeze({
    sequencer: {ids: ['sequencer']},
    tokenMagicFX: {ids: ['tokenmagic']},
    dfredsConvenientEffects: {ids: ['dfreds-convenient-effects']},
    jb2a: {ids: ['JB2A_DnD5e', 'jb2a_patreon'], title: /\bJB2A\b|Jules\s*(?:&|and)\s*Ben/i},
    bossLoot: {ids: ['boss-loot-assets-free', 'boss-loot-assets-premium'], title: /\bBoss\s*Loot\b|\bBLFX\b/i},
    animatedSpellEffectsCartoon: {ids: ['animated-spell-effects-cartoon']},
    animatedSpellEffectsClassic: {ids: ['animated-spell-effects']}
});

export function getOptionalModuleStatus(modules = game.modules) {
    const installed = [...modules.entries()];
    return Object.fromEntries(Object.entries(OPTIONAL_MODULES).map(([key, spec]) => {
        const matches = installed.filter(([id, mod]) =>
            spec.ids.includes(id) || Boolean(spec.title?.test(mod.title ?? ''))
        ).map(([id, mod]) => ({id, active: Boolean(mod.active), version: mod.version ?? null}));
        return [key, {installed: matches.length > 0, active: matches.some(mod => mod.active), modules: matches}];
    }));
}
