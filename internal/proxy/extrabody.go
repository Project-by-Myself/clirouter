package proxy

import (
	"slices"
	"strings"

	"github.com/tidwall/sjson"
)

// pathEscaper makes an extra_body field name literal for sjson, so a name
// such as "a.b" sets that top-level field instead of a nested one.
var pathEscaper = strings.NewReplacer(`\`, `\\`, ".", `\.`, "*", `\*`, "?", `\?`, "|", `\|`, "#", `\#`, "@", `\@`, ":", `\:`)

// applyExtraBody sets the provider's extra_body fields on an upstream
// request body. It never modifies body in place: in passthrough mode body is
// the client's own request, reused across retries.
func applyExtraBody(body []byte, extra map[string]any) ([]byte, error) {
	keys := make([]string, 0, len(extra))
	for k := range extra {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	out := body
	for _, k := range keys {
		var err error
		if out, err = sjson.SetBytes(out, pathEscaper.Replace(k), extra[k]); err != nil {
			return nil, err
		}
	}
	return out, nil
}
