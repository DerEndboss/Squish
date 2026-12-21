# Security policy

Squish runs entirely in your browser and has no server component, so there is no account or stored data to protect.
Still, a bug in the way it handles files or in the service worker could matter.

## Reporting a vulnerability

Please report security problems privately, using this repository's "Report a vulnerability" button on the Security tab
(GitHub private vulnerability reporting). Do not open a public issue for them.

Include the browser and version, the steps to reproduce, and a sample file if the problem depends on one. You can expect
a first answer within a week. Fixes are released as a new version of the site; there are no older supported versions to
patch.

## What is in scope

- Anything that makes Squish send an image or its contents to a third party.
- Script injection through file names, SVG or other image input.
- Problems in the service worker or the offline cache that could serve the wrong content.

Problems in the browsers themselves or in the upstream codecs are best reported to their maintainers; tell us as well so
we can update the dependency.
