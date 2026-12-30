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

function setup({ shortcuts = { 'agent.cycle': ['tab'] }, route = 'session', enabled = true } = {}) {
  const layers = [];
  const events = [];
  const original = { providerID: 'provider', modelID: 'original', variant: 'high' };
  const state = { selection: original, route, settings: { enabled }, choice: undefined };

  plugin.setup({
    storage: {
      store: (_key, { initial }) => [
        state.settings ?? initial,
        async (mutate) => mutate(state.settings),
      ],
    },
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
      dialog: { select: async () => state.choice },
    },
  });

  const [keys, palette] = layers;
  const find = (layer, id) => layer.commands.find((command) => command.id === id);
  return { layers, events, state, original, keys, palette, find };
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

test('is inactive while disabled or off the home and session screens', () => {
  const disabled = setup({ enabled: false });
  assert.equal(disabled.find(disabled.keys, 'sticky-model.agent-cycle').enabled(), false);

  const elsewhere = setup({ route: 'settings' });
  const command = elsewhere.find(elsewhere.keys, 'sticky-model.agent-cycle');
  assert.equal(command.enabled(), false);
  assert.equal(command.run(), false);
  assert.deepEqual(elsewhere.events, []);
});

test('the settings menu saves the choice', async () => {
  const { palette, state, events, find } = setup();
  const settings = find(palette, 'sticky-model.settings');
  assert.deepEqual(settings.slash, { name: 'sticky' });

  state.choice = false;
  await settings.run();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.settings.enabled, false);
  assert.match(events.at(-1).message, /off/);

  state.choice = undefined;
  await settings.run();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.settings.enabled, false);
});

test('toBinding maps display names back to key names', () => {
  assert.equal(toBinding(['tab']), 'tab');
  assert.equal(toBinding(['↑', 'ctrl+pgdn']), 'up,ctrl+pagedown');
  assert.equal(toBinding(['ctrl+x ↓']), 'ctrl+x down');
  assert.equal(toBinding([]), false);
  assert.equal(toBinding(undefined), false);
});
