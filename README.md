# opencode-sticky-model

*generated with LLM assistance*

A TUI plugin for OpenCode that keeps the current model and reasoning variant when switching agents. Without it, each agent restores the model it last used, so switching from plan to build can silently change the model.

## Installation

### From GitHub

Add the repository to the `plugins` array in `~/.config/opencode/cli.json`. OpenCode installs Git sources through npm, so no clone is required.

```json
{
  "plugins": ["github:sirmspencer/opencode-sticky-model"]
}
```

Append `#<tag>` or `#<commit>` to pin a version.

### From a local clone

```sh
git clone https://github.com/sirmspencer/opencode-sticky-model.git ~/opencode-sticky-model
```

```json
{
  "plugins": ["/Users/you/opencode-sticky-model"]
}
```

## Usage

The plugin is active on the home and session screens only.

### Turning it on and off

`/sticky`, or **Sticky model settings** in the command palette, turns the plugin on or off. The choice persists across restarts. While off, each agent restores its own model.

### Switching agents

The plugin takes over the keys bound to OpenCode's `agent.cycle` (next agent) and `agent.cycle.reverse` (previous agent) and keeps the current model and variant when either is pressed. It has no key settings of its own; rebind the OpenCode commands in `cli.json` to change the keys. By default `agent.cycle` is `shift+tab` and `agent.cycle.reverse` is unbound.

```json
{
  "keybinds": { "agent.cycle": "tab", "agent.cycle.reverse": "shift+tab" }
}
```

**Switch agent and keep model** in the command palette switches to the next agent.

## How it works

OpenCode's plugin API can read the selected model but cannot set it directly. The plugin records the model and variant, runs OpenCode's agent command, and, if the model changed, steps through the recent-models list until the original model is selected again. It then restores the variant.

## Limitations

- The original model must be in the recent-models list. The search stops after 16 steps or on the first repeated model, and an error toast reports the failure.
- Restoring a different variant updates OpenCode's saved variant preference for that model.
- The switch assumes OpenCode applies agent and model commands synchronously.

## Tests

```sh
node --test
```

The tests use Node's built-in test runner with simulated OpenCode commands and run offline. Node.js 22 or later is required.

## References

Inspired by [Betman258/opencode-sticky-model](https://github.com/Betman258/opencode-sticky-model). Related discussion: [anomalyco/opencode#54375](https://github.com/anomalyco/opencode/issues/54375).
