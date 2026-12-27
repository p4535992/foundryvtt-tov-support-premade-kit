import {MODULE_ID, SYSTEM_ID} from './constants.mjs';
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
        optionalModules: getOptionalModuleStatus()
    };
}

Hooks.once('init', () => {
    if (game.system?.id !== SYSTEM_ID) return;
    registerSettings();
    game.modules.get(MODULE_ID).api = Object.freeze({
        getStatus,
        getAnimationAssets: animationLibrary.getAssets,
        getAnimationAssetPath: animationLibrary.getAssetPath
    });
});

Hooks.once('ready', async () => {
    if (game.system?.id !== SYSTEM_ID) return;
    await animationLibrary.load();
    debug('Local animation library initialized.', getStatus());
});

Hooks.once('sequencer.ready', async () => {
    if (game.system?.id !== SYSTEM_ID || !game.modules.get('sequencer')?.active) return;
    await animationLibrary.registerSequencer();
});
