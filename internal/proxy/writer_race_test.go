package proxy

import (
	"net/http"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Project-by-Myself/clirouter/internal/ir"
	"github.com/Project-by-Myself/clirouter/internal/translate"
)

type doneRW struct {
	h        http.Header
	done     atomic.Bool
	lateHits atomic.Int32
}

func (w *doneRW) Header() http.Header { return w.h }
func (w *doneRW) WriteHeader(int)     {}
func (w *doneRW) Write(b []byte) (int, error) {
	if w.done.Load() {
		w.lateHits.Add(1)
	}
	return len(b), nil
}
func (w *doneRW) Flush() {
	if w.done.Load() {
		w.lateHits.Add(1)
	}
}

// The keepalive goroutine can wake from its timer, block on c.mu while
// stop() runs, and then write a ping after the handler returned (when
// net/http has already recycled the response's bufio.Writer).
func TestKeepaliveNoWriteAfterStop(t *testing.T) {
	rw := &doneRW{h: http.Header{}}
	c := newClientWriter(rw, translate.For(ir.FormatAnthropic), true)
	c.mu.Lock()
	c.headerSent = true // stream already committed; lastWrite is old
	c.keepalive(time.Millisecond, time.Millisecond)
	time.Sleep(20 * time.Millisecond) // timer fired; goroutine now blocked on c.mu
	// Equivalent of stop() + handler return happening before the goroutine
	// gets the lock: stop closes stopc and marks the writer stopped under mu.
	close(c.stopc)
	c.stopped = true
	c.stopOnce.Do(func() {})
	rw.done.Store(true)
	c.mu.Unlock()
	time.Sleep(20 * time.Millisecond)
	if n := rw.lateHits.Load(); n > 0 {
		t.Fatalf("keepalive wrote/flushed %d times after stop()", n)
	}
}

// fail() drops c.mu between checking headerSent and writing, so the
// keepalive can commit SSE headers in between: the header map is written
// by two goroutines and the error response is silently discarded.
func TestFailDoesNotRaceKeepalive(t *testing.T) {
	lost := 0
	for i := 0; i < 300; i++ {
		rw := &doneRW{h: http.Header{}}
		c := newClientWriter(rw, translate.For(ir.FormatAnthropic), true)
		var wg sync.WaitGroup
		wg.Add(1)
		c.keepalive(200*time.Microsecond, time.Hour)
		go func() {
			defer wg.Done()
			time.Sleep(200 * time.Microsecond)
			c.fail(http.StatusTooManyRequests, "rate_limit_error", "all accounts cooling down", 3*time.Second, nil)
		}()
		wg.Wait()
		c.stop()
		_, _, status, _ := c.state()
		if status == http.StatusOK && rw.h.Get("Retry-After") != "" {
			lost++
		}
	}
	if lost > 0 {
		t.Fatalf("%d/300 runs: client got 200 SSE ping stream with no error event (429 lost)", lost)
	}
}
