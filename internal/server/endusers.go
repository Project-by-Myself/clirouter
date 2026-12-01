package server

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/Project-by-Myself/clirouter/internal/config"
	"github.com/Project-by-Myself/clirouter/internal/usage"
)

// endUserView is one person in GET /admin/api/end-users: their config entry
// (if listed), the tier that applies and their usage.
type endUserView struct {
	ID      string `json:"id"`
	Listed  bool   `json:"listed"`
	Tier    string `json:"tier,omitempty"`    // assigned tier
	Applied string `json:"applied,omitempty"` // tier in effect (assigned or default)
	Blocked bool   `json:"blocked,omitempty"`
	Note    string `json:"note,omitempty"`
	Status  string `json:"status"` // active | blocked | over_budget | unregistered
	// Current budget period (from the live counters).
	Period    string     `json:"period"`
	PeriodEnd *time.Time `json:"period_end,omitempty"`
	Used      float64    `json:"used_usd"`
	UsedTok   int64      `json:"used_tokens"`
	BudgetUSD float64    `json:"budget_usd,omitempty"`
	BudgetTok int64      `json:"budget_tokens,omitempty"`
	RPM       int        `json:"rpm,omitempty"`
	// Usage over the requested range (from the daily rollup).
	Requests int64   `json:"requests"`
	Errors   int64   `json:"errors"`
	Cost     float64 `json:"cost_usd"`
	LastDay  string  `json:"last_day,omitempty"`
}

// adminEndUsers lists listed people plus everyone with usage in the range
// (?range=30d, default 30 days).
func (s *Server) adminEndUsers(w http.ResponseWriter, r *http.Request) {
	days := 30
	if v := r.URL.Query().Get("range"); v != "" {
		if _, err := fmt.Sscanf(strings.TrimSuffix(v, "d"), "%d", &days); err != nil || days <= 0 || days > 3660 {
			jsonErr(w, http.StatusBadRequest, "range: want a number of days such as 30d")
			return
		}
	}
	cfg := s.h.Runtime().Cfg
	eu := &cfg.EndUsers
	byID := map[string]*endUserView{}
	for _, u := range eu.Users {
		byID[u.ID] = &endUserView{ID: u.ID, Listed: true, Tier: u.Tier, Blocked: u.Blocked, Note: u.Note}
	}
	if s.store != nil {
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		defer cancel()
		rows, err := s.store.EndUserUsage(ctx, time.Now().AddDate(0, 0, -(days-1)), 5000)
		if err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		for _, row := range rows {
			v := byID[row.EndUser]
			if v == nil {
				v = &endUserView{ID: row.EndUser}
				byID[row.EndUser] = v
			}
			v.Requests, v.Errors, v.Cost, v.LastDay = row.Requests, row.Errors, row.Cost, row.LastDay
		}
	}
	out := make([]*endUserView, 0, len(byID))
	for _, v := range byID {
		tier, _ := eu.TierFor(v.ID)
		period := config.PeriodMonthly
		if tier != nil {
			v.Applied, v.BudgetUSD, v.BudgetTok, v.RPM = tier.Name, tier.BudgetUSD, tier.BudgetTokens, tier.RPM
			period = config.NormPeriod(tier.BudgetPeriod)
		}
		s.h.Usage.Ensure(usage.EndUser, v.ID, period)
		snap := s.h.Usage.Snapshot(usage.EndUser, v.ID)
		v.Period, v.PeriodEnd, v.Used, v.UsedTok = snap.Period, snap.PeriodEnd, snap.Cost, snap.Input+snap.Output
		switch {
		case v.Blocked:
			v.Status = "blocked"
		case !v.Listed && eu.RequireKnown:
			v.Status = "unregistered"
		case tier != nil && s.h.Usage.OverBudget(usage.EndUser, v.ID, tier.BudgetUSD, tier.BudgetTokens):
			v.Status = "over_budget"
		default:
			v.Status = "active"
		}
		out = append(out, v)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Cost != out[j].Cost {
			return out[i].Cost > out[j].Cost
		}
		return out[i].ID < out[j].ID
	})
	jsonOK(w, map[string]any{
		"default_tier":  eu.DefaultTier,
		"require_known": eu.RequireKnown,
		"forward_ids":   eu.ForwardIDs,
		"tiers":         nonNil(eu.Tiers),
		"users":         out,
		"range_days":    days,
	})
}

func nonNil[T any](xs []T) []T {
	if xs == nil {
		return []T{}
	}
	return xs
}

// endUserPatch sets a person's tier, block flag or note; nil = unchanged.
type endUserPatch struct {
	Tier    *string `json:"tier"`
	Blocked *bool   `json:"blocked"`
	Note    *string `json:"note"`
}

// adminPutEndUser creates or updates one person (PUT /admin/api/end-users/{id}).
// Scripts use it to move people between tiers or block someone who left.
func (s *Server) adminPutEndUser(w http.ResponseWriter, r *http.Request) {
	id := config.NormEndUserID(r.PathValue("id"))
	if id == "" || len(id) > config.MaxEndUserIDLen {
		jsonErr(w, http.StatusBadRequest, "invalid end-user id")
		return
	}
	var p endUserPatch
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&p); err != nil {
		jsonErr(w, http.StatusBadRequest, "invalid JSON: "+err.Error())
		return
	}
	var out config.EndUser
	_, status, err := s.mutate(func(c *config.Config) (int, error) {
		eu := &c.EndUsers
		u := eu.Lookup(id)
		if u == nil {
			eu.Users = append(eu.Users, config.EndUser{ID: id})
			u = &eu.Users[len(eu.Users)-1]
		}
		if p.Tier != nil {
			if *p.Tier != "" && eu.Tier(*p.Tier) == nil {
				return http.StatusBadRequest, fmt.Errorf("tier %q is not defined", *p.Tier)
			}
			u.Tier = *p.Tier
		}
		if p.Blocked != nil {
			u.Blocked = *p.Blocked
		}
		if p.Note != nil {
			u.Note = *p.Note
		}
		out = *u
		return 0, nil
	})
	if err != nil {
		jsonErr(w, status, err.Error())
		return
	}
	jsonOK(w, out)
}

// adminDeleteEndUser removes a person's entry; their usage history stays.
func (s *Server) adminDeleteEndUser(w http.ResponseWriter, r *http.Request) {
	id := config.NormEndUserID(r.PathValue("id"))
	_, status, err := s.mutate(func(c *config.Config) (int, error) {
		users := c.EndUsers.Users
		for i := range users {
			if users[i].ID == id {
				c.EndUsers.Users = append(users[:i:i], users[i+1:]...)
				return 0, nil
			}
		}
		return http.StatusNotFound, errors.New("no such end user")
	})
	if err != nil {
		jsonErr(w, status, err.Error())
		return
	}
	jsonOK(w, map[string]bool{"ok": true})
}
