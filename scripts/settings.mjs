import {MODULE_ID} from './constants.mjs';

export function registerSettings() {
    game.settings.register(MODULE_ID, 'debug', {
        name: 'TOVSUPPORTPREMADEKIT.Settings.Debug.Name',
        hint: 'TOVSUPPORTPREMADEKIT.Settings.Debug.Hint',
        scope: 'client',
        config: true,
        type: Boolean,
        default: false
    });
}

export function debug(...args) {
    if (game.settings.get(MODULE_ID, 'debug')) console.debug(`[${MODULE_ID}]`, ...args);
}
