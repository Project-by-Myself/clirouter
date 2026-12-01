# syntax=docker/dockerfile:1
# Multi-stage build: dashboard (Node) → static Go binary → distroless runtime.

FROM node:20-alpine AS web
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=web /src/web/dist ./web/dist
ARG VERSION=dev COMMIT= DATE=
ARG TARGETOS TARGETARCH
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath \
      -ldflags "-s -w \
        -X github.com/Project-by-Myself/clirouter/internal/buildinfo.Version=${VERSION} \
        -X github.com/Project-by-Myself/clirouter/internal/buildinfo.Commit=${COMMIT} \
        -X github.com/Project-by-Myself/clirouter/internal/buildinfo.Date=${DATE}" \
      -o /out/clirouter ./cmd/clirouter && mkdir -p /out/data

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/clirouter /usr/local/bin/clirouter
# Pre-create /data owned by nonroot so a fresh named volume is writable.
COPY --from=build --chown=65532:65532 /out/data /data
# Config, SQLite log and encrypted OAuth tokens live in /data (mount a volume).
ENV CLIROUTER_CONFIG=/data/config.yaml \
    CLIROUTER_LISTEN=0.0.0.0:8317
VOLUME ["/data"]
EXPOSE 8317
USER nonroot:nonroot
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/usr/local/bin/clirouter", "healthcheck", "--url", "http://127.0.0.1:8317"]
ENTRYPOINT ["/usr/local/bin/clirouter"]
CMD ["serve"]
