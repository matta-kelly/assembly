# The door's image: node, git, ssh, skopeo and the podman client, then the door at the version it is built from. It is
# built from the repo's root. It starts each worktree's crate workspace through the host's podman socket, so every path
# it hands podman is a host path, mounted at the same path in here. crate, the host's install, is mounted read-only.
# trixie, for git 2.47: crate's hooks pick a change onto main with `cherry-pick --empty` (git 2.45 and later).
FROM docker.io/library/node:22.23.4-trixie-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl git openssh-client skopeo \
  && rm -rf /var/lib/apt/lists/*

# podman-remote, the client only, pinned by version and by the release's sha256.
ARG PODMAN=6.1.4
ARG PODMAN_SHA256=af1f85c22214088a0a9986b9c82b4c9b5b74eda8ecaa6c8cca82b1a63f339b4a
RUN curl -fsSL -o /tmp/podman.tgz "https://github.com/containers/podman/releases/download/v${PODMAN}/podman-remote-static-linux_amd64.tar.gz" \
  && echo "${PODMAN_SHA256}  /tmp/podman.tgz" | sha256sum -c - \
  && tar -xzf /tmp/podman.tgz -C /tmp \
  && install /tmp/bin/podman-remote-static-linux_amd64 /usr/local/bin/podman \
  && rm -rf /tmp/podman.tgz /tmp/bin

ENV CONTAINER_HOST=unix:///run/podman/podman.sock

# ssh to `localhost` is ssh to the host: a repo's remote on crate is core@localhost when crate is on the same machine,
# and in here localhost is the container. The host key stays localhost's, so the host's known_hosts holds for it.
RUN printf 'Host localhost\n  HostName host.containers.internal\n  HostKeyAlias localhost\n' > /etc/ssh/ssh_config.d/host.conf

# crate, the host's install, is mounted read-only here.
ENV PATH=/usr/local/share/crate/bin:$PATH

# The door, at the version it is built from: node's own modules only, so no install.
WORKDIR /app
COPY door door
# `door`: the command line by name, for `podman exec <container> door --caller <name>`, a caller's forced command
RUN printf '#!/bin/sh\nexec node --disable-warning=ExperimentalWarning /app/door/main.ts "$@"\n' > /usr/local/bin/door \
  && chmod 755 /usr/local/bin/door
USER node
# The container only holds the door for each exec: it waits, and does nothing else.
ENTRYPOINT ["sleep", "infinity"]
