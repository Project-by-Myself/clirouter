package server

import (
	"testing"
)

// Requests that carry no credential (a dashboard opened on a new origin
// before the password is typed, or a probe without a key) must not use up
// the failure budget; wrong credentials still do.
func TestLockoutCountsOnlyWrongCredentials(t *testing.T) {
	s, hs := newTestServer(t)
	setAdminPassword(s, "right-password")

	for i := 0; i < 50; i++ {
		if c, _ := get(t, hs.URL+"/admin/api/status"); c != 401 {
			t.Fatalf("admin without password #%d: %d", i, c)
		}
		if c, _ := get(t, hs.URL+"/v1/models"); c != 401 {
			t.Fatalf("v1 without key #%d: %d", i, c)
		}
	}
	if c, _ := get(t, hs.URL+"/admin/api/status", "Authorization", "Bearer right-password"); c != 200 {
		t.Fatalf("right password after empty attempts: %d", c)
	}

	for i := 0; i < 10; i++ {
		get(t, hs.URL+"/admin/api/status", "Authorization", "Bearer wrong")
	}
	if c, _ := get(t, hs.URL+"/admin/api/status", "Authorization", "Bearer right-password"); c != 429 {
		t.Fatalf("after 10 wrong passwords: %d, want 429", c)
	}

	for i := 0; i < 30; i++ {
		get(t, hs.URL+"/v1/models", "Authorization", "Bearer sk-wrong")
	}
	if c, _ := get(t, hs.URL+"/v1/models", "Authorization", "Bearer sk-test"); c != 429 {
		t.Fatalf("after 30 wrong keys: %d, want 429", c)
	}
}
