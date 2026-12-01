package proxy

import (
	"fmt"
	"net/http"

	"github.com/tidwall/gjson"
	"github.com/tidwall/sjson"

	"github.com/Project-by-Myself/clirouter/internal/config"
	"github.com/Project-by-Myself/clirouter/internal/ir"
	"github.com/Project-by-Myself/clirouter/internal/usage"
)

// EndUserHeader names the person a request is made for. It works with every
// client format and takes precedence over the body fields.
const EndUserHeader = "X-Clirouter-End-User"

// endUserID extracts the raw end-user id from a request: the header, else
// the format's own field (OpenAI "user" / "safety_identifier", Anthropic
// metadata.user_id). Gemini has no such field; use the header.
func endUserID(r *http.Request, f ir.Format, body []byte) string {
	if v := r.Header.Get(EndUserHeader); v != "" {
		return v
	}
	switch f {
	case ir.FormatAnthropic:
		return gjson.GetBytes(body, "metadata.user_id").String()
	case ir.FormatChat, ir.FormatResponses:
		for _, v := range gjson.GetManyBytes(body, "user", "safety_identifier") {
			if s := v.String(); s != "" {
				return s
			}
		}
	}
	return ""
}

// stripEndUserID removes the end-user fields from a request body so ids
// (often email addresses) are not sent upstream.
func stripEndUserID(f ir.Format, body []byte) []byte {
	var paths []string
	switch f {
	case ir.FormatAnthropic:
		paths = []string{"metadata.user_id"}
	case ir.FormatChat, ir.FormatResponses:
		paths = []string{"user", "safety_identifier"}
	}
	for _, p := range paths {
		if gjson.GetBytes(body, p).Exists() {
			if b, err := sjson.DeleteBytes(body, p); err == nil {
				body = b
			}
		}
	}
	return body
}

// admitEndUser applies the end-user tier of the person named in the request,
// for keys with end_users enabled. It returns the normalised id to record
// ("" when end users do not apply) and a release func for the rate-limit
// slot.
func (h *Handler) admitEndUser(rt *Runtime, keyName string, raw, model string) (string, func(), *admitErr) {
	noop := func() {}
	k := rt.Keys[keyName]
	if k == nil || k.EndUsers == config.EndUsersOff {
		return "", noop, nil
	}
	id := config.NormEndUserID(raw)
	if id == "" {
		if k.EndUsers == config.EndUsersRequired {
			return "", nil, &admitErr{status: http.StatusBadRequest, typ: "invalid_request_error",
				msg: fmt.Sprintf("API key %q must name the end user of each request: set the \"user\" field (OpenAI), metadata.user_id (Anthropic) or the %s header", k.Name, EndUserHeader)}
		}
		return "", noop, nil
	}
	if len(id) > config.MaxEndUserIDLen {
		return "", nil, &admitErr{status: http.StatusBadRequest, typ: "invalid_request_error", msg: fmt.Sprintf("end-user id is longer than %d characters", config.MaxEndUserIDLen)}
	}
	eu := &rt.Cfg.EndUsers
	tier, u := eu.TierFor(id)
	if u == nil && eu.RequireKnown {
		return "", nil, &admitErr{status: http.StatusForbidden, typ: "permission_error", msg: fmt.Sprintf("end user %q is not registered", id)}
	}
	if u != nil && u.Blocked {
		return "", nil, &admitErr{status: http.StatusForbidden, typ: "permission_error", msg: fmt.Sprintf("end user %q is blocked", id)}
	}
	if tier == nil {
		// No tier applies: track usage only.
		h.Usage.Ensure(usage.EndUser, id, config.PeriodMonthly)
		return id, noop, nil
	}
	if !tier.AllowsModel(model) {
		return "", nil, &admitErr{status: http.StatusForbidden, typ: "permission_error", msg: fmt.Sprintf("model %q is not allowed for end user %q (tier %q)", model, id, tier.Name)}
	}
	h.Usage.Ensure(usage.EndUser, id, tier.BudgetPeriod)
	if h.Usage.OverBudget(usage.EndUser, id, tier.BudgetUSD, tier.BudgetTokens) {
		return "", nil, &admitErr{status: http.StatusPaymentRequired, typ: "billing_error",
			msg: fmt.Sprintf("end user %q reached the %s budget of tier %q", id, config.NormPeriod(tier.BudgetPeriod), tier.Name)}
	}
	release, wait, lim := h.Usage.Acquire(usage.EndUser, id, tier.RPM, tier.TPM, 0)
	if lim != usage.LimitNone {
		msg := fmt.Sprintf("end user %q (tier %q) is limited to %d requests per minute", id, tier.Name, tier.RPM)
		if lim == usage.LimitTPM {
			msg = fmt.Sprintf("end user %q (tier %q) is limited to %d tokens per minute", id, tier.Name, tier.TPM)
		}
		return "", nil, &admitErr{status: http.StatusTooManyRequests, typ: "rate_limit_error", msg: msg, retryAfter: wait}
	}
	return id, release, nil
}
