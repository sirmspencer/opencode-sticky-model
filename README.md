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

The plugin is on by default. To turn it off, set the `enabled` option in its `cli.json` entry:

```json
{
  "plugins": [{ "package": "github:sirmspencer/opencode-sticky-model", "options": { "enabled": false } }]
}
```

OpenCode applies the change without a restart. While off, each agent restores its own model. With [opencode-config](https://github.com/sirmspencer/opencode-config) installed, the option is also available under **Plugins** in `/config`.

### Switching agents

The plugin takes over the keys bound to OpenCode's `agent.cycle` (next agent) and `agent.cycle.reverse` (previous agent) and keeps the current model and variant when either is pressed. It has no key settings of its own; rebind the OpenCode commands in `cli.json` to change the keys. By default `agent.cycle` is `shift+tab` and `agent.cycle.reverse` is unbound.

```json
{
  "keybinds": { "agent.cycle": "tab", "agent.cycle.reverse": "shift+tab" }
}
```

## How it works

The plugin records the model and variant, runs OpenCode's agent command, and, if the model changed, steps through the recent-models list until the original model is selected again. It then restores the variant.

## Limitations

- The original model must be in the recent-models list, which OpenCode fills only when a model is picked in the model picker. This matters only when agents are configured with different models: if an agent's `model` is set in config and has never been picked, switching away from it to an agent with a different model cannot restore it. A warning toast reports this, and the selected model is then whichever recent model the search ended on. With a single default model, every agent starts on the same model and nothing needs restoring.
- Restoring a different variant updates OpenCode's saved variant preference for that model.
- The switch assumes OpenCode applies agent and model commands synchronously.

## Tests

```sh
node --test
```

The tests use Node's built-in test runner with simulated OpenCode commands and run offline. Node.js 22 or later is required.
