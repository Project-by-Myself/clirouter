package main

import (
	"errors"
	"flag"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"sort"
	"strings"
	"time"

	"github.com/Project-by-Myself/clirouter/internal/config"
)

// localKeyPlaceholder is sent when no client key is given. clirouter accepts
// any value from localhost while no api_keys are configured; the clients
// themselves refuse to start without some token.
const localKeyPlaceholder = "clirouter-local"

type launchOpts struct {
	url, key, model, small, shell string
	args                          []string
}

// runLaunch implements `clirouter claude|codex|env`: point a coding agent at
// the gateway without editing shell profiles or tool config files.
func runLaunch(cmd string, argv []string) int {
	fs := flag.NewFlagSet(cmd, flag.ContinueOnError)
	o := launchOpts{}
	cfgPath := fs.String("config", defaultConfigPath(), "config used to find the gateway address")
	fs.StringVar(&o.url, "url", os.Getenv("CLIROUTER_URL"), "gateway URL, e.g. http://10.0.0.5:8317 (env CLIROUTER_URL)")
	fs.StringVar(&o.key, "key", os.Getenv("CLIROUTER_API_KEY"), "client key (env CLIROUTER_API_KEY)")
	fs.StringVar(&o.model, "model", os.Getenv("CLIROUTER_MODEL"), "model, alias or combo (env CLIROUTER_MODEL)")
	fs.StringVar(&o.small, "small-model", "", "model for Claude Code background tasks (default: --model)")
	fs.StringVar(&o.shell, "shell", "sh", "env only: sh | fish | powershell")
	if err := fs.Parse(argv); err != nil {
		if errors.Is(err, flag.ErrHelp) {
			return 0
		}
		return 2
	}
	o.args = fs.Args()
	if o.url == "" {
		o.url = urlFromConfig(*cfgPath)
	}
	o.url = strings.TrimRight(o.url, "/")
	if o.key == "" {
		o.key = localKeyPlaceholder
	}
	if o.small == "" {
		o.small = o.model
	}

	switch cmd {
	case "env":
		printEnv(os.Stdout, o.shell, claudeEnv(o))
		return 0
	case "claude":
		checkGateway(o.url)
		return execTool("claude", o.args, claudeEnv(o), []string{"ANTHROPIC_API_KEY"})
	case "codex":
		checkGateway(o.url)
		return execTool("codex", append(codexArgs(o), o.args...), map[string]string{"CLIROUTER_API_KEY": o.key}, nil)
	}
	return 2
}

func claudeEnv(o launchOpts) map[string]string {
	env := map[string]string{
		"ANTHROPIC_BASE_URL":   o.url,
		"ANTHROPIC_AUTH_TOKEN": o.key,
	}
	if o.model != "" {
		// Setting the per-tier defaults routes /model, subagents and
		// background tasks through the same model instead of claude-* names.
		env["ANTHROPIC_MODEL"] = o.model
		env["ANTHROPIC_DEFAULT_OPUS_MODEL"] = o.model
		env["ANTHROPIC_DEFAULT_SONNET_MODEL"] = o.model
		env["ANTHROPIC_DEFAULT_HAIKU_MODEL"] = o.small
	}
	return env
}

func codexArgs(o launchOpts) []string {
	q := func(s string) string { return fmt.Sprintf("%q", s) } // TOML basic string
	a := []string{
		"-c", "model_provider=" + q("clirouter"),
		"-c", "model_providers.clirouter.name=" + q("clirouter"),
		"-c", "model_providers.clirouter.base_url=" + q(o.url+"/v1"),
		"-c", "model_providers.clirouter.wire_api=" + q("responses"),
		"-c", "model_providers.clirouter.env_key=" + q("CLIROUTER_API_KEY"),
	}
	if o.model != "" {
		a = append(a, "-m", o.model)
	}
	return a
}

// urlFromConfig derives a URL this machine can reach from the config's
// listen address; a wildcard bind is reached through loopback.
func urlFromConfig(path string) string {
	listen := "127.0.0.1:8317"
	if cfg, err := config.Load(path); err == nil && cfg.Listen != "" {
		listen = cfg.Listen
	}
	return urlFromListen(listen)
}

func urlFromListen(listen string) string {
	host, port, err := net.SplitHostPort(listen)
	if err != nil {
		return "http://127.0.0.1:8317"
	}
	if ip := net.ParseIP(host); host == "" || (ip != nil && ip.IsUnspecified()) {
		host = "127.0.0.1"
	}
	return "http://" + net.JoinHostPort(host, port)
}

// checkGateway warns (but does not stop) when the gateway is unreachable,
// which is otherwise reported by the tool as an opaque connection error.
func checkGateway(url string) {
	c := &http.Client{Timeout: 2 * time.Second}
	resp, err := c.Get(url + "/healthz")
	if err == nil {
		resp.Body.Close()
		if resp.StatusCode == http.StatusOK {
			return
		}
		err = fmt.Errorf("status %s", resp.Status)
	}
	fmt.Fprintf(os.Stderr, "clirouter: warning: gateway at %s is not reachable (%v); start it with `clirouter serve` or pass --url\n", url, err)
}

// runHealthcheck probes /healthz and exits non-zero when it does not answer
// 200. Distroless images have no curl, so the binary checks itself.
func runHealthcheck(argv []string) int {
	fs := flag.NewFlagSet("healthcheck", flag.ContinueOnError)
	cfgPath := fs.String("config", defaultConfigPath(), "config used to find the gateway address")
	url := fs.String("url", os.Getenv("CLIROUTER_URL"), "gateway URL (env CLIROUTER_URL)")
	if fs.Parse(argv) != nil {
		return 2
	}
	u := *url
	if u == "" {
		if l := os.Getenv("CLIROUTER_LISTEN"); l != "" {
			u = urlFromListen(l)
		} else {
			u = urlFromConfig(*cfgPath)
		}
	}
	c := &http.Client{Timeout: 3 * time.Second}
	resp, err := c.Get(strings.TrimRight(u, "/") + "/healthz")
	if err != nil {
		fmt.Fprintln(os.Stderr, "unhealthy:", err)
		return 1
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		fmt.Fprintln(os.Stderr, "unhealthy:", resp.Status)
		return 1
	}
	return 0
}

// execTool runs name with extra environment, forwarding stdio and the exit
// code. Interrupts reach the child through the terminal's process group; the
// parent only waits for it.
func execTool(name string, args []string, env map[string]string, unset []string) int {
	bin, err := exec.LookPath(name)
	if err != nil {
		fmt.Fprintf(os.Stderr, "clirouter: %s not found in PATH\n", name)
		return 127
	}
	cmd := exec.Command(bin, args...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	drop := map[string]bool{}
	for _, k := range unset {
		drop[k] = true
	}
	for k := range env {
		drop[k] = true
	}
	for _, kv := range os.Environ() {
		if k, _, _ := strings.Cut(kv, "="); !drop[k] {
			cmd.Env = append(cmd.Env, kv)
		}
	}
	for k, v := range env {
		cmd.Env = append(cmd.Env, k+"="+v)
	}
	// Catch (rather than ignore) signals: ignored dispositions would be
	// inherited by the child, caught ones are reset to default on exec.
	sig := make(chan os.Signal, 4)
	signal.Notify(sig, os.Interrupt)
	defer signal.Stop(sig)
	if err := cmd.Run(); err != nil {
		var ee *exec.ExitError
		if errors.As(err, &ee) {
			return ee.ExitCode()
		}
		fmt.Fprintf(os.Stderr, "clirouter: %v\n", err)
		return 1
	}
	return 0
}

func printEnv(w *os.File, shell string, env map[string]string) {
	keys := make([]string, 0, len(env))
	for k := range env {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		v := env[k]
		switch shell {
		case "fish":
			fmt.Fprintf(w, "set -gx %s %s\n", k, shQuote(v))
		case "powershell", "pwsh":
			fmt.Fprintf(w, "$env:%s = '%s'\n", k, strings.ReplaceAll(v, "'", "''"))
		default:
			fmt.Fprintf(w, "export %s=%s\n", k, shQuote(v))
		}
	}
}

func shQuote(s string) string { return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'" }
