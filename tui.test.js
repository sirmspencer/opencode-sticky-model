import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { toBinding } from './keys.js';

// OpenCode supplies this module at runtime.
register(
  'data:text/javascript,' +
    encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    if (specifier === '@opencode/plugin/tui') {
      return {
        url: 'data:text/javascript,export const Plugin = { define: (definition) => definition };',
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  }
`),
  import.meta.url,
);
const { default: plugin } = await import('./tui.js');

function setup({ shortcuts = { 'agent.cycle': ['tab'] }, route = 'session', options = {} } = {}) {
  const layers = [];
  const events = [];
  const original = { providerID: 'provider', modelID: 'original', variant: 'high' };
  const state = { selection: original, route };

  const cleanup = plugin.setup({
    options,
    keymap: {
      layer: (factory) => layers.push(factory()),
      shortcuts: (id) => shortcuts[id] ?? [],
      commands: () => [{ id: 'agent.cycle' }, { id: 'agent.cycle.reverse' }],
      dispatch(id) {
        events.push(id);
        state.selection = id.startsWith('agent.cycle')
          ? { providerID: 'provider', modelID: 'other' }
          : { ...original, variant: 'low' };
      },
    },
    ui: {
      router: { current: () => ({ type: state.route }) },
      model: {
        current: () => state.selection,
        variant: {
          set(value) {
            state.selection = { ...state.selection, variant: value };
            return true;
          },
        },
      },
      toast: { show: (toast) => events.push(toast) },
    },
  });

  const [keys, palette] = layers;
  const find = (layer, id) => layer.commands.find((command) => command.id === id);
  return { layers, events, state, original, keys, palette, find, cleanup };
}

test('binds the sticky commands to the configured agent keys', () => {
  const { keys, find } = setup({ shortcuts: { 'agent.cycle': ['tab'], 'agent.cycle.reverse': ['shift+tab'] } });
  assert.equal(keys.mode, 'base');
  assert.equal(find(keys, 'sticky-model.agent-cycle').bind, 'tab');
  assert.equal(find(keys, 'sticky-model.agent-cycle-reverse').bind, 'shift+tab');
});

test('leaves a sticky command unbound when its agent command has no keys', () => {
  const { keys, find } = setup({ shortcuts: {} });
  assert.equal(find(keys, 'sticky-model.agent-cycle').bind, false);
  assert.equal(find(keys, 'sticky-model.agent-cycle-reverse').bind, false);
});

test('switches the agent and restores the model in each direction', () => {
  const { keys, events, state, original, find } = setup();
  find(keys, 'sticky-model.agent-cycle').run();
  assert.deepEqual(events.splice(0), ['agent.cycle', 'model.cycle_recent']);
  assert.deepEqual(state.selection, original);

  find(keys, 'sticky-model.agent-cycle-reverse').run();
  assert.deepEqual(events.splice(0), ['agent.cycle.reverse', 'model.cycle_recent']);
  assert.deepEqual(state.selection, original);
});

test('registers nothing but its description while disabled', () => {
  const disabled = setup({ options: { enabled: false } });
  assert.deepEqual(disabled.layers, []);
  const registry = globalThis[Symbol.for('opencode-config.plugins')];
  assert.equal([...registry.values()].at(-1).title, 'Sticky model');
  disabled.cleanup();
  assert.equal(registry.size, 0);
});

test('is on when the option is not set', () => {
  const unset = setup();
  assert.equal(unset.layers.length, 2);
  unset.cleanup();
});

test('is inactive off the home and session screens', () => {
  const elsewhere = setup({ route: 'settings' });
  const command = elsewhere.find(elsewhere.keys, 'sticky-model.agent-cycle');
  assert.equal(command.enabled(), false);
  assert.equal(command.run(), false);
  assert.deepEqual(elsewhere.events, []);
});

test('has no settings command', () => {
  const { palette } = setup();
  assert.deepEqual(
    palette.commands.map((command) => command.id),
    ['sticky-model.agent-cycle.palette'],
  );
});

test('toBinding maps display names back to key names', () => {
  assert.equal(toBinding(['tab']), 'tab');
  assert.equal(toBinding(['↑', 'ctrl+pgdn']), 'up,ctrl+pagedown');
  assert.equal(toBinding(['ctrl+x ↓']), 'ctrl+x down');
  assert.equal(toBinding([]), false);
  assert.equal(toBinding(undefined), false);
});
