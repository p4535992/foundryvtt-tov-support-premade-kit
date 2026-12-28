import {MODULE_ID} from './constants.mjs';
import {createModuleSettings} from './core/runtime.mjs';

export const {registerSettings, debug, reportError} = createModuleSettings(MODULE_ID, 'SUPPORTPREMADEKITTOV');
