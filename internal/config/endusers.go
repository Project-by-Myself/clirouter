package config

import (
	"fmt"
	"strings"
)

// End-user modes of a client key (ClientKey.EndUsers).
const (
	EndUsersOff      = ""         // ignore end-user ids (default; personal keys, coding agents)
	EndUsersOn       = "on"       // apply tiers when the request names an end user
	EndUsersRequired = "required" // reject requests that do not name an end user
)

// MaxEndUserIDLen bounds end-user ids taken from requests.
const MaxEndUserIDLen = 128

// EndUsers configures per-end-user budgets for service keys: one key (e.g.
// a CRM backend) serves many people and names each request's person in the
// OpenAI "user" field, Anthropic metadata.user_id or the X-Clirouter-End-User
// header. Each person gets the limits of a tier.
type EndUsers struct {
	// DefaultTier applies to people not listed in Users. Empty = no limits
	// for unlisted people (their usage is still tracked).
	DefaultTier string `yaml:"default_tier,omitempty" json:"default_tier,omitempty"`
	// RequireKnown rejects people not listed in Users, so a service cannot
	// dodge limits by sending made-up ids.
	RequireKnown bool `yaml:"require_known,omitempty" json:"require_known,omitempty"`
	// ForwardIDs keeps the end-user id in the request sent upstream. Off by
	// default: ids are often email addresses, and upstreams do not need them.
	ForwardIDs bool      `yaml:"forward_ids,omitempty" json:"forward_ids,omitempty"`
	Tiers      []Tier    `yaml:"tiers,omitempty" json:"tiers"`
	Users      []EndUser `yaml:"users,omitempty" json:"users"`
}

// Tier is a named set of per-person limits. Zero values mean unlimited.
type Tier struct {
	Name         string   `yaml:"name" json:"name"`
	BudgetUSD    float64  `yaml:"budget_usd,omitempty" json:"budget_usd,omitempty"`
	BudgetTokens int64    `yaml:"budget_tokens,omitempty" json:"budget_tokens,omitempty"`
	BudgetPeriod string   `yaml:"budget_period,omitempty" json:"budget_period,omitempty"` // daily | weekly | monthly (default) | total
	RPM          int      `yaml:"rpm,omitempty" json:"rpm,omitempty"`
	TPM          int64    `yaml:"tpm,omitempty" json:"tpm,omitempty"`
	Models       []string `yaml:"models,omitempty" json:"models,omitempty"` // allowed models; empty = the key's
}

// EndUser assigns a person to a tier.
type EndUser struct {
	ID      string `yaml:"id" json:"id"` // e.g. an email address; matched case-insensitively
	Tier    string `yaml:"tier,omitempty" json:"tier,omitempty"`
	Blocked bool   `yaml:"blocked,omitempty" json:"blocked,omitempty"` // e.g. left the company
	Note    string `yaml:"note,omitempty" json:"note,omitempty"`
}

// NormEndUserID is the canonical form of an end-user id.
func NormEndUserID(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

// AllowsModel reports whether the tier allows model (empty list = all).
func (t *Tier) AllowsModel(model string) bool { return modelAllowed(t.Models, model) }

// Tier returns the named tier.
func (e *EndUsers) Tier(name string) *Tier {
	for i := range e.Tiers {
		if e.Tiers[i].Name == name {
			return &e.Tiers[i]
		}
	}
	return nil
}

// Lookup returns the configured entry for an id (already normalised).
func (e *EndUsers) Lookup(id string) *EndUser {
	for i := range e.Users {
		if e.Users[i].ID == id {
			return &e.Users[i]
		}
	}
	return nil
}

// TierFor resolves the tier of an end user: their own, else the default.
// known reports whether the id is listed.
func (e *EndUsers) TierFor(id string) (t *Tier, u *EndUser) {
	u = e.Lookup(id)
	name := e.DefaultTier
	if u != nil && u.Tier != "" {
		name = u.Tier
	}
	return e.Tier(name), u
}

func (e *EndUsers) validate() []error {
	var errs []error
	tiers := map[string]bool{}
	for i := range e.Tiers {
		t := &e.Tiers[i]
		t.Name = strings.TrimSpace(t.Name)
		switch {
		case t.Name == "":
			errs = append(errs, fmt.Errorf("end_users.tiers[%d]: name is required", i))
		case tiers[t.Name]:
			errs = append(errs, fmt.Errorf("end_users.tiers: duplicate tier %q", t.Name))
		}
		tiers[t.Name] = true
		if t.BudgetUSD < 0 || t.BudgetTokens < 0 || t.RPM < 0 || t.TPM < 0 {
			errs = append(errs, fmt.Errorf("end_users tier %q: limits must not be negative", t.Name))
		}
		if !validPeriod(t.BudgetPeriod) {
			errs = append(errs, fmt.Errorf("end_users tier %q: unknown budget_period %q", t.Name, t.BudgetPeriod))
		}
	}
	if e.DefaultTier != "" && !tiers[e.DefaultTier] {
		errs = append(errs, fmt.Errorf("end_users.default_tier %q is not a defined tier", e.DefaultTier))
	}
	seen := map[string]bool{}
	for i := range e.Users {
		u := &e.Users[i]
		u.ID = NormEndUserID(u.ID)
		switch {
		case u.ID == "":
			errs = append(errs, fmt.Errorf("end_users.users[%d]: id is required", i))
		case len(u.ID) > MaxEndUserIDLen:
			errs = append(errs, fmt.Errorf("end_users.users[%d]: id longer than %d characters", i, MaxEndUserIDLen))
		case seen[u.ID]:
			errs = append(errs, fmt.Errorf("end_users.users: duplicate id %q", u.ID))
		}
		seen[u.ID] = true
		if u.Tier != "" && !tiers[u.Tier] {
			errs = append(errs, fmt.Errorf("end user %q: tier %q is not defined", u.ID, u.Tier))
		}
	}
	return errs
}

// modelAllowed matches model against a list of names; a trailing "*" is a
// prefix match. An empty list allows every model.
func modelAllowed(list []string, model string) bool {
	if len(list) == 0 {
		return true
	}
	m := strings.ToLower(model)
	for _, p := range list {
		p = strings.ToLower(strings.TrimSpace(p))
		if p == "*" || p == m {
			return true
		}
		if pre, ok := strings.CutSuffix(p, "*"); ok && strings.HasPrefix(m, pre) {
			return true
		}
	}
	return false
}
