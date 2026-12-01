// Package buildinfo reports the version of the running binary.
//
// Release builds set the variables with -ldflags:
//
//	-X github.com/Project-by-Myself/clirouter/internal/buildinfo.Version=1.2.3
//	-X github.com/Project-by-Myself/clirouter/internal/buildinfo.Commit=abc123
//	-X github.com/Project-by-Myself/clirouter/internal/buildinfo.Date=2026-11-30T00:00:00Z
//
// Other builds (go build, go install) fall back to the module version and
// VCS stamp that the Go toolchain embeds.
package buildinfo

import (
	"fmt"
	"runtime"
	"runtime/debug"
	"strings"
)

var (
	Version = "dev"
	Commit  = ""
	Date    = ""
)

func init() {
	bi, ok := debug.ReadBuildInfo()
	if !ok {
		Version = strings.TrimPrefix(Version, "v")
		return
	}
	if Version == "dev" && bi.Main.Version != "" && bi.Main.Version != "(devel)" {
		Version = strings.TrimPrefix(bi.Main.Version, "v")
	}
	Version = strings.TrimPrefix(Version, "v")
	dirty := false
	for _, s := range bi.Settings {
		switch s.Key {
		case "vcs.revision":
			if Commit == "" {
				Commit = s.Value
			}
		case "vcs.time":
			if Date == "" {
				Date = s.Value
			}
		case "vcs.modified":
			dirty = s.Value == "true"
		}
	}
	if len(Commit) > 12 {
		Commit = Commit[:12]
	}
	if dirty && Commit != "" && !strings.HasSuffix(Commit, "-dirty") {
		Commit += "-dirty"
	}
}

// String is the one-line description printed by `clirouter version`.
func String() string {
	s := "clirouter " + Version
	if Commit != "" {
		s += " (" + Commit
		if Date != "" {
			s += ", " + Date
		}
		s += ")"
	}
	return fmt.Sprintf("%s %s/%s %s", s, runtime.GOOS, runtime.GOARCH, runtime.Version())
}

// Info is the structured form, served by the status API.
func Info() map[string]string {
	return map[string]string{"version": Version, "commit": Commit, "date": Date, "go": runtime.Version()}
}
