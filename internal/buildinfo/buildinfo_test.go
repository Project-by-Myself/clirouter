package buildinfo

import (
	"strings"
	"testing"
)

func TestStringHasVersion(t *testing.T) {
	if Version == "" || strings.HasPrefix(Version, "v") {
		t.Fatalf("Version = %q, want non-empty without a leading v", Version)
	}
	if s := String(); !strings.HasPrefix(s, "clirouter "+Version) {
		t.Fatalf("String() = %q", s)
	}
	if Info()["version"] != Version {
		t.Fatal("Info() version mismatch")
	}
}
