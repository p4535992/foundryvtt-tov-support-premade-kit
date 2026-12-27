# Versioned animation libraries

The files under `animated-spell-effects/` are regular, tracked files, not Git
submodules, Git LFS pointers or remote URLs. Media are imported incrementally; the current index lists the
exact committed selection. The full pinned libraries contain 1,221 WebM and
151 OGG (approximately 1.33 GB); they have not all been imported yet.

`sources.json` records the exact upstream revisions and expected totals.
`animated-spell-effects/index.json` contains only the present media files and
their Git blob SHA-1 hashes and sizes. Its `complete` field indicates whether
all locked media are present. Foundry loads only this local index, never the
upstream repositories.

To import the remaining assets, start from a clean Git checkout with Node.js
20+ and Git installed:

```sh
npm run assets:import
git add assets/animated-spell-effects
git commit -m "Vendor complete pinned animation libraries"
```

The importer fetches the exact upstream Git commits into temporary repositories,
reads media and notices without executing upstream scripts, verifies each
original Git blob and the full expected counts and byte totals, then replaces
the managed asset directory with the complete version. It refuses to overwrite
uncommitted changes. The command performs no commit or push itself. Allow at
least several GB of temporary disk space. After reviewing the result, push to
your own repository using your normal Git credentials. Future imports can use
the same process after intentionally updating the source lock.

See [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for attribution and
license considerations.
