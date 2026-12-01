package usage

import (
	"testing"

	"github.com/Project-by-Myself/clirouter/internal/config"
)

// A budget_period change while requests are in flight leaks their
// concurrency slots: release() decrements the replaced subject.
func TestSyncKeepsInflightAccounting(t *testing.T) {
	cfg := &config.Config{APIKeys: []config.ClientKey{{Name: "k", MaxParallel: 1}}}
	tr := New(nil)
	tr.Sync(cfg)
	release, _, lim := tr.Acquire(Key, "k", 0, 0, 1)
	if lim != LimitNone {
		t.Fatal("first acquire refused")
	}
	cfg2 := &config.Config{APIKeys: []config.ClientKey{{Name: "k", MaxParallel: 1, BudgetPeriod: "daily"}}}
	tr.Sync(cfg2) // e.g. PATCH /admin/api/keys/k {"budget_period":"daily"}
	release()     // the in-flight request finishes
	if got := tr.Snapshot(Key, "k").Inflight; got != 0 {
		t.Errorf("inflight after release = %d, want 0", got)
	}
	if _, _, lim := tr.Acquire(Key, "k", 0, 0, 1); lim != LimitNone {
		t.Errorf("key permanently locked out: limit=%v", lim)
	}
}
