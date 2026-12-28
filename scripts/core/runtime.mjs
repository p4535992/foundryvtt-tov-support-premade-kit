// System-independent services. No optional module APIs are called here.
export function getModuleStatus(id, modules = globalThis.game?.modules) {
    const module = modules?.get(id);
    return {installed: Boolean(module), active: Boolean(module?.active), version: module?.version ?? null};
}

export function getDependencyStatus(ids, modules = globalThis.game?.modules) {
    return Object.fromEntries(ids.map(id => [id, getModuleStatus(id, modules)]));
}

export function createModuleSettings(moduleId, localePrefix, {
    getGame = () => globalThis.game, logger = console
} = {}) {
    function registerSettings() {
        getGame().settings.register(moduleId, 'debug', {
            name: localePrefix + '.Settings.Debug.Name',
            hint: localePrefix + '.Settings.Debug.Hint',
            scope: 'client', config: true, type: Boolean, default: false
        });
    }
    function debug(...args) {
        if (getGame().settings.get(moduleId, 'debug')) logger.debug(`[${moduleId}]`, ...args);
    }
    function reportError(phase, error) {
        logger.error(`[${moduleId}] ${phase}`, error);
    }
    return Object.freeze({registerSettings, debug, reportError});
}

export function registerAnimationHooks(library, {
    hooks = globalThis.Hooks,
    getModules = () => globalThis.game?.modules,
    isSupported = () => true,
    onReady = () => {}
} = {}) {
    hooks.once('ready', async () => {
        if (!isSupported()) return;
        await library.load();
        await onReady();
    });
    hooks.once('sequencer.ready', async () => {
        if (!isSupported() || !getModules()?.get('sequencer')?.active) return;
        await library.registerSequencer();
    });
}
