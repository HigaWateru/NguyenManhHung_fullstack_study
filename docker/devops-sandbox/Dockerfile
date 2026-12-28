# ==============================================================================
# Fullstack Study DevOps Sandbox Image (Sysbox-compatible, non-root)
# Contains: bash, git, curl, jq, nginx, docker-cli, hadolint, actionlint, nektos/act
# Build: docker build -t fullstack-devops-sandbox:latest ./docker/devops-sandbox
# Run ONLY under Sysbox runtime (--runtime=sysbox-runc), NEVER --privileged.
# ==============================================================================
FROM debian:bookworm-slim AS base

ARG HADOLINT_VERSION=v2.12.0
ARG ACTIONLINT_VERSION=1.7.1
ARG ACT_VERSION=0.2.69

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
      bash \
      ca-certificates \
      curl \
      git \
      jq \
      nginx \
      procps \
      iproute2 \
      tar \
      gzip \
      python3 \
    && rm -rf /var/lib/apt/lists/*

# Install hadolint
RUN ARCH=$(dpkg --print-architecture) \
    && if [ "$ARCH" = "arm64" ]; then HL_ARCH="arm64"; else HL_ARCH="x86_64"; fi \
    && curl -fsSL "https://github.com/hadolint/hadolint/releases/download/${HADOLINT_VERSION}/hadolint-Linux-${HL_ARCH}" -o /usr/local/bin/hadolint \
    && chmod +x /usr/local/bin/hadolint

# Install actionlint
RUN ARCH=$(dpkg --print-architecture) \
    && if [ "$ARCH" = "arm64" ]; then AL_ARCH="arm64"; else AL_ARCH="amd64"; fi \
    && curl -fsSL "https://github.com/rhysd/actionlint/releases/download/v${ACTIONLINT_VERSION}/actionlint_${ACTIONLINT_VERSION}_linux_${AL_ARCH}.tar.gz" \
       | tar -xz -C /usr/local/bin actionlint \
    && chmod +x /usr/local/bin/actionlint

# Install nektos/act (local GitHub Actions runner)
RUN ARCH=$(dpkg --print-architecture) \
    && if [ "$ARCH" = "arm64" ]; then ACT_ARCH="arm64"; else ACT_ARCH="x86_64"; fi \
    && curl -fsSL "https://github.com/nektos/act/releases/download/v${ACT_VERSION}/act_Linux_${ACT_ARCH}.tar.gz" \
       | tar -xz -C /usr/local/bin act \
    && chmod +x /usr/local/bin/act

# Install static Docker CLI (connects only inside Sysbox inner daemon if configured)
RUN curl -fsSL "https://download.docker.com/linux/static/stable/x86_64/docker-27.3.1.tgz" \
      | tar -xz --strip-components=1 -C /usr/local/bin docker/docker || true

# Create non-root learner user (uid=1000, gid=1000)
RUN groupadd -g 1000 learner \
    && useradd -m -u 1000 -g 1000 -s /bin/bash learner \
    && mkdir -p /workspace \
    && chown -R learner:learner /workspace /var/log/nginx /var/lib/nginx

USER learner
WORKDIR /workspace

CMD ["sleep", "infinity"]
