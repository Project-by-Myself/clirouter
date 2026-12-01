.PHONY: build web go test lint bench run clean release docker

VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null | sed 's/^v//' || echo dev)
COMMIT  ?= $(shell git rev-parse --short=12 HEAD 2>/dev/null)
DATE    ?= $(shell date -u +%Y-%m-%dT%H:%M:%SZ)
PKG     := github.com/Project-by-Myself/clirouter/internal/buildinfo
LDFLAGS := -s -w -X $(PKG).Version=$(VERSION) -X $(PKG).Commit=$(COMMIT) -X $(PKG).Date=$(DATE)
GOBUILD := CGO_ENABLED=0 go build -trimpath -ldflags "$(LDFLAGS)"
TARGETS := darwin/arm64 darwin/amd64 linux/amd64 linux/arm64 windows/amd64

build: web go

web:
	cd web && npm ci && npm run build

go:
	$(GOBUILD) -o bin/clirouter ./cmd/clirouter

test:
	go vet ./... && go test -race ./...

lint:
	@test -z "$$(gofmt -l cmd internal web)" || { gofmt -l cmd internal web; echo "gofmt needed"; exit 1; }
	go vet ./...

bench:
	go test -run xxx -bench . -benchmem ./internal/...

run: go
	./bin/clirouter

# Cross-compile release archives plus SHA256SUMS into dist/ (dashboard is built first).
release: web
	rm -rf dist && mkdir -p dist
	for t in $(TARGETS); do \
	  os=$${t%/*}; arch=$${t#*/}; ext=$$( [ $$os = windows ] && echo .exe ); \
	  name=clirouter_$(VERSION)_$${os}_$${arch}; \
	  mkdir -p dist/$$name && \
	  GOOS=$$os GOARCH=$$arch $(GOBUILD) -o dist/$$name/clirouter$$ext ./cmd/clirouter && \
	  cp LICENSE README.md dist/$$name/ && \
	  if [ $$os = windows ]; then (cd dist && zip -qr $$name.zip $$name); \
	  else tar -C dist -czf dist/$$name.tar.gz $$name; fi && \
	  rm -rf dist/$$name || exit 1; \
	done
	cd dist && sha256sum clirouter_* > SHA256SUMS

docker:
	docker build --build-arg VERSION=$(VERSION) --build-arg COMMIT=$(COMMIT) --build-arg DATE=$(DATE) -t clirouter:$(VERSION) .

clean:
	rm -rf bin dist web/dist/assets
