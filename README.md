# Support Premade Kit - ToV

An independent starter module for Foundry VTT's
[Black Flag Roleplaying system](https://foundryvtt.com/packages/black-flag)
(Tales of the Valiant).

This is a sister project to
[Support Premade Kit - D&D5e](https://github.com/p4535992/foundryvtt-support-premade-kit-dnd5e),
sharing only system-independent infrastructure and animation assets.
It does not depend on the D&D5e system or its automation modules.

**Status:** 0.1.0 development scaffold. No spells, items, class features,
mechanics, compendiums or native Black Flag automations are implemented yet.
No actor or item documents are modified by the starter.

## Requirements

| Component | Target / requirement |
| --- | --- |
| [Foundry VTT](https://foundryvtt.com/) | V14, minimum target 14.371 |
| [Black Flag Roleplaying](https://foundryvtt.com/packages/black-flag) | System ID `black-flag` |
| Required Foundry modules | None |

The manifest targets Foundry V14. Black Flag 3.0.079 declares Foundry 14.359+
compatibility in the official catalog. No system version has been tested by
this kit in a live world yet.

## Optional system-independent modules

| Module | Purpose / current status |
| --- | --- |
| [Sequencer](https://foundryvtt.com/packages/sequencer/) | Register and play the kit's own animation entries |
| [Token Magic FX](https://foundryvtt.com/packages/tokenmagic) | Candidate for token effects; detection only |
| [DFreds Convenient Effects](https://foundryvtt.com/packages/dfreds-convenient-effects) | Optional custom active effects; detection only, live compatibility not tested |
| Jules & Ben's Animated Assets ([Free](https://foundryvtt.com/packages/JB2A_DnD5e), [Patreon and documentation](https://jb2a.com/)) | Optional media provider; detection only |
| [Boss Loot / BLFX](https://foundryvtt.com/creators/boss-loot/) ([Free](https://foundryvtt.com/packages/boss-loot-assets-free)) | Optional media provider; detection only; Black Flag editor support not established |

The manifest recommends Sequencer, DFreds, Token Magic FX, JB2A Free
(`JB2A_DnD5e`) and BLFX Free (`boss-loot-assets-free`). All are optional;
paid media variants are diagnostic alternatives. No provider-specific game
logic or Black Flag editor compatibility is assumed. The latest BLFX release
manifest was not available for direct inspection. DFreds supports custom
ActiveEffects without DAE; its pre-built D&D5e/SW5e effects are not assumed
compatible with Black Flag.

CAT 1.0.1 and DAE 14.6.14 explicitly declare `dnd5e` as their supported
system. DFreds 9.3.5 does not require DAE. Consequently, this kit deliberately
has no required D&D5e automation modules, and does not recommend DAE for
Black Flag. Native Foundry ActiveEffects are used instead.

## Integrated animation libraries

These independent, media-only collections are also used by our sister project.
Their original legacy Foundry scripts are not executed.

| Collection | WebM upstream | OGG upstream | Declared license |
| --- | ---: | ---: | --- |
| [Animated Spell Effects: Cartoon](https://github.com/jendave/animated-spell-effects-cartoon) | 845 | 151 | GPL v3 |
| [Animated Spell Effects](https://github.com/jackkerouac/animated-spell-effects) | 376 | 0 | GPL v3 |
| Total | 1,221 | 151 | |

> [!IMPORTANT]
> The complete pinned library is committed as regular Git files, not submodules:
> 1,372 original media files (1,330,014,938 bytes). The
> [local asset index](assets/animated-spell-effects/index.json) records
> `complete: true`. No further import is required; the importer can reproduce it.

Original artist and author: Jack Kerouac. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), the preserved
[GPL v3 license](licenses/animated-spell-effects-GPL-3.0.txt), and
[assets/sources.json](assets/sources.json) for the exact upstream revisions.

From a clean checkout, with Git and Node.js 20+ installed:

```sh
npm run assets:import
npm test
git add assets/animated-spell-effects
git commit -m "Vendor complete pinned animation libraries"
```

The importer verifies the original media blob hashes and copies the original
notices. It does not automatically commit or push, and the Foundry module
never downloads media at runtime. See [assets/README.md](assets/README.md)
for instructions and licensing considerations.

### Runtime animation API

```js
const api = game.modules.get('support-premade-kit-tov').api;
const status = api.getStatus();
const assets = await api.getAnimationAssets();
const file = await api.getAnimationAssetPath('classic.spell-effects.air.clouds_lightning_circle_01');
```

With Sequencer active, the kit registers a separate namespace
`support-premade-kit-tov-ase`. For example:

```js
await new Sequence()
    .effect()
    .file('support-premade-kit-tov-ase.classic.spell-effects.air.clouds_lightning_circle_01')
    .atLocation(token)
    .play();
```

The adapter and playback still need testing in a real Black Flag V14 world.

## Shared runtime infrastructure

The two Support Premade Kits use identical `scripts/core/runtime.mjs` and
`scripts/core/effects.mjs` implementations for module diagnostics, client
settings, logging, animation hooks and native ActiveEffect operations.
D&D5e automation descriptors remain separate (shared, 2014, 2024 and generic)
and run through CAT/Midi-QOL/DAE. ToV uses native Black Flag automations.
Neither kit automatically creates or removes effects when enabled.

The public API exposes `getStatus().requiredModules` and `effects.find(actor, key)`,
`effects.create(actor, key, data)`, and `effects.remove(actor, key)`.
Effect data must match the target system. Writes require actor ownership; the
helper tags created effects with this kit's flag and removes only matching
owned effects. Sequential repeated creation with the same key returns the
existing effect; concurrent requests are not deduplicated. DFreds and the
other optional modules are detected but their APIs are not called yet.

## Project layout

```text
module.json                  Foundry manifest
package.json                 Node test and asset import commands
scripts/
  constants.mjs              Module and system identity
  module.mjs                 Native Foundry lifecycle
  settings.mjs               Debug settings
  core/                      Shared runtime, hooks, diagnostics and native effects
  animations/                Local catalog and Sequencer adapter
  integrations/              Generic optional module detection
  automations/               Empty native Black Flag automation registry
assets/                      Source lock, media, index and upstream notices
licenses/                    Original third-party license
lang/                        English and Italian localization
packData/                    Future Black Flag compendium source
tools/                       Full-library asset importer
test/                        Unit and lifecycle tests
```

## Local development

Place the checkout under the Foundry user data
`Data/modules/support-premade-kit-tov/` directory, enable the module in a
Black Flag world, and inspect its status from the browser console.

```sh
npm test
```

The initial tests use mocked Foundry/Sequencer APIs and validate the committed
media against their original Git hashes. A full live Foundry test and
distribution packaging remain future work.

## Acknowledgements and licensing

The framework is independently developed. The animation assets retain their
upstream GPL v3 notices and source references. Redistribution requires review
of the applicable asset rights and license obligations. The license of the
kit's own code has not yet been selected. This is not an official product of
the original asset authors or of the Black Flag system's maintainers.
