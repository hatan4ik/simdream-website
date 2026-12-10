# Self-hosted CI runner image for the heavy jobs (see README.md in this folder).
# Base: community GitHub Actions runner (Ubuntu noble) with ephemeral mode and
# automatic repo-scoped registration via ACCESS_TOKEN.
FROM node:26-bookworm-slim AS node26

# Pinned by digest like the workflows pin actions by SHA (tag at pin time: ubuntu-noble).
FROM myoung34/github-runner@sha256:9609c8c386860a0673f06cf51c6e106c00f34a4929af55adfd8bb906105f6952

# Node 26 copied from the official image (noble's distro node is 18, too old for the
# Playwright installer); jobs still take their Node from actions/setup-node, this copy
# only serves the build step below and shell debugging.
COPY --from=node26 /usr/local /usr/local

# Bake Playwright's Chromium system libraries so each ephemeral job skips the apt round trip.
RUN npx -y playwright@1.65.2 install-deps chromium && rm -rf /var/lib/apt/lists/*
