import {MODULE_ID, SYSTEM_ID, REQUIRED_MODULE_IDS} from './constants.mjs';
import {getDependencyStatus, registerAnimationHooks} from './core/runtime.mjs';
import {effects} from './core/effects.mjs';
import {registerSettings, debug} from './settings.mjs';
import {getOptionalModuleStatus} from './integrations/optional.mjs';
import {createAnimationLibrary} from './animations/library.mjs';
import {automations} from './automations/index.mjs';

const animationLibrary = createAnimationLibrary();

function getStatus() {
    return {
        system: {
            id: game.system?.id ?? null,
            version: game.system?.version ?? null,
            supported: game.system?.id === SYSTEM_ID
        },
        automationCount: automations.length,
        animations: animationLibrary.getStatus(),
        requiredModules: getDependencyStatus(REQUIRED_MODULE_IDS),
        optionalModules: getOptionalModuleStatus()
    };
}

Hooks.once('init', () => {
    if (game.system?.id !== SYSTEM_ID) return;
    registerSettings();
    game.modules.get(MODULE_ID).api = Object.freeze({
        getStatus,
        getAnimationAssets: animationLibrary.getAssets,
        getAnimationAssetPath: animationLibrary.getAssetPath,
        effects
    });
});

registerAnimationHooks(animationLibrary, {
    isSupported: () => game.system?.id === SYSTEM_ID,
    onReady: () => debug('Local animation library initialized.', getStatus())
});
