// Command clirouter is a single-binary LLM gateway for coding agents.
//
//	clirouter [serve] [--config path] [--listen addr]   run the gateway (default)
//	clirouter claude [flags] [-- claude args]           run Claude Code through clirouter
//	clirouter codex  [flags] [-- codex args]            run Codex CLI through clirouter
//	clirouter env    [flags]                            print shell exports for Claude Code
//	clirouter healthcheck                               probe /healthz (container HEALTHCHECK)
//	clirouter version                                   print the version
package main

import (
	"fmt"
	"os"
	"strings"

	"github.com/Project-by-Myself/clirouter/internal/buildinfo"
)

const usage = `clirouter — a fast, single-binary LLM gateway for coding agents.

Usage:
  clirouter [serve] [--config PATH] [--listen ADDR]   Run the gateway (default command)
  clirouter claude  [--model M] [--url U] [--key K] [-- ARGS]
                                                      Run Claude Code through clirouter
  clirouter codex   [--model M] [--url U] [--key K] [-- ARGS]
                                                      Run Codex CLI through clirouter
  clirouter env     [--model M] [--url U] [--key K] [--shell sh|fish|powershell]
                                                      Print environment exports for Claude Code
  clirouter healthcheck [--url U]                     Exit 0 if the gateway answers /healthz (for containers)
  clirouter version                                   Print version information
  clirouter help                                      Show this help

Environment:
  CLIROUTER_CONFIG   config path (default ~/.clirouter/config.yaml)
  CLIROUTER_LISTEN   listen address override for "serve"
  CLIROUTER_URL      gateway URL for claude/codex/env (default: from the config's listen)
  CLIROUTER_API_KEY  client key for claude/codex/env
  CLIROUTER_MODEL    default model, alias or combo for claude/codex/env
`

func main() {
	args := os.Args[1:]
	cmd := ""
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		cmd, args = args[0], args[1:]
	}
	switch cmd {
	case "", "serve":
		for _, a := range args {
			switch a {
			case "--version", "-version":
				fmt.Println(buildinfo.String())
				return
			case "-h", "-help", "--help":
				fmt.Print(usage)
				return
			}
		}
		runServe(args)
	case "version":
		fmt.Println(buildinfo.String())
	case "claude", "codex", "env":
		os.Exit(runLaunch(cmd, args))
	case "healthcheck":
		os.Exit(runHealthcheck(args))
	case "help":
		fmt.Print(usage)
	default:
		fmt.Fprintf(os.Stderr, "clirouter: unknown command %q\n\n%s", cmd, usage)
		os.Exit(2)
	}
}
