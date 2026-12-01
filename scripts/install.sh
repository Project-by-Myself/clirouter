#!/bin/sh
# Install the latest (or a given) clirouter release.
#
#   curl -fsSL https://raw.githubusercontent.com/Project-by-Myself/clirouter/main/scripts/install.sh | sh
#   curl -fsSL .../install.sh | sh -s -- --version 0.2.0 --dir /usr/local/bin
#
# Downloads the archive for this OS/arch from GitHub Releases, verifies it
# against SHA256SUMS and installs the binary. Nothing else is changed.
set -eu

REPO="Project-by-Myself/clirouter"
VERSION=""
DIR=""

say() { printf '%s\n' "$*" >&2; }

while [ $# -gt 0 ]; do
  case "$1" in
    --version) VERSION="${2#v}"; shift 2 ;;
    --dir) DIR="$2"; shift 2 ;;
    -h|--help) say "usage: install.sh [--version X.Y.Z] [--dir DIR]"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

die() { say "error: $*"; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "$1 is required"; }

need curl
need tar
need uname

os=$(uname -s | tr '[:upper:]' '[:lower:]')
case "$os" in
  linux|darwin) ;;
  *) die "unsupported OS: $os (on Windows download the .zip from https://github.com/$REPO/releases)" ;;
esac
arch=$(uname -m)
case "$arch" in
  x86_64|amd64) arch=amd64 ;;
  arm64|aarch64) arch=arm64 ;;
  *) die "unsupported architecture: $arch" ;;
esac

if [ -z "$VERSION" ]; then
  VERSION=$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" \
    | sed -n 's/.*"tag_name": *"v\{0,1\}\([^"]*\)".*/\1/p' | head -n1)
  [ -n "$VERSION" ] || die "could not determine the latest release"
fi

if [ -z "$DIR" ]; then
  if [ -w /usr/local/bin ]; then DIR=/usr/local/bin; else DIR="$HOME/.local/bin"; fi
fi
mkdir -p "$DIR"

name="clirouter_${VERSION}_${os}_${arch}"
base="https://github.com/$REPO/releases/download/v$VERSION"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

say "Downloading clirouter $VERSION ($os/$arch)..."
curl -fsSL "$base/$name.tar.gz" -o "$tmp/$name.tar.gz" || die "download failed: $base/$name.tar.gz"
curl -fsSL "$base/SHA256SUMS" -o "$tmp/SHA256SUMS" || die "download failed: $base/SHA256SUMS"

expected=$(grep " $name.tar.gz\$" "$tmp/SHA256SUMS" | cut -d' ' -f1)
[ -n "$expected" ] || die "$name.tar.gz is not listed in SHA256SUMS"
if command -v sha256sum >/dev/null 2>&1; then
  actual=$(sha256sum "$tmp/$name.tar.gz" | cut -d' ' -f1)
else
  actual=$(shasum -a 256 "$tmp/$name.tar.gz" | cut -d' ' -f1)
fi
[ "$expected" = "$actual" ] || die "checksum mismatch for $name.tar.gz"

tar -xzf "$tmp/$name.tar.gz" -C "$tmp"
install -m 0755 "$tmp/$name/clirouter" "$DIR/clirouter" 2>/dev/null \
  || { cp "$tmp/$name/clirouter" "$DIR/clirouter" && chmod 0755 "$DIR/clirouter"; }

say "Installed $("$DIR/clirouter" version) to $DIR/clirouter"
case ":$PATH:" in
  *":$DIR:"*) ;;
  *) say "Note: $DIR is not in PATH; add it, e.g. export PATH=\"$DIR:\$PATH\"" ;;
esac
say ""
say "Start the gateway:   clirouter"
say "Open the dashboard:  http://127.0.0.1:8317"
say "Run Claude Code:     clirouter claude"
