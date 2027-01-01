import { Plugin } from '@opencode/plugin/tui';
import { toBinding } from './keys.js';
import { switchAgentKeepingModel } from './memory-switch.js';

const TITLE = 'Switch agent and keep model';
const MESSAGES = {
  'no-model': 'No model is selected to keep. The agent was not switched.',
  'agent-unavailable': 'The agent switch command is unavailable. The agent was not switched.',
  failed: 'Switching the agent or restoring the model failed. Check the current agent and model.',
};

// Each sticky command wraps one built-in agent command and takes over that command's keys, as configured in
// cli.json. A built-in command with no keys leaves its sticky command unbound.
const DIRECTIONS = [
  { id: 'sticky-model.agent-cycle', command: 'agent.cycle' },
  { id: 'sticky-model.agent-cycle-reverse', command: 'agent.cycle.reverse' },
];

// Describes the cli.json options to opencode-config, which shows them as a form. Nothing else reads it.
const REGISTRY = Symbol.for('opencode-config.plugins');
const DESCRIPTOR = {
  version: 1,
  title: 'Sticky model',
  options: [
    {
      key: ['enabled'],
      type: 'boolean',
      label: 'Keep model when switching agents',
      description: 'While off, each agent uses its own model',
      default: true,
    },
  ],
};

export default Plugin.define({
  id: 'opencode-sticky-model',
  setup(context) {
    const registry = (globalThis[REGISTRY] ??= new Map());
    registry.set(import.meta.url, DESCRIPTOR);
    const cleanup = () => registry.delete(import.meta.url);
    // OpenCode restarts the plugin when its options change, so this holds for the whole setup. While off nothing is
    // registered, and the agent keys reach OpenCode's own commands.
    if (context.options?.enabled === false) return cleanup;

    const onScreen = () => {
      const type = context.ui.router.current().type;
      return type === 'home' || type === 'session';
    };

    const run = (command) => {
      if (!onScreen()) return false;
      const result = switchAgentKeepingModel(command, {
        current: () => context.ui.model.current(),
        canDispatch: (id) => {
          const entry = context.keymap.commands().find((item) => item.id === id);
          if (!entry) return false;
          return typeof entry.enabled === 'function' ? entry.enabled() : entry.enabled !== false;
        },
        dispatch: (id) => context.keymap.dispatch(id),
        setVariant: (value) => context.ui.model.variant.set(value),
      });
      if (result.status === 'not-recent') {
        const model = `${result.model.providerID}/${result.model.modelID}`;
        context.ui.toast.show({
          message: `Couldn't restore ${model}: it isn't in your recent models. Pick it once in the model picker to make it restorable.`,
          variant: 'warning',
        });
        return;
      }
      const message = MESSAGES[result.status];
      if (message) context.ui.toast.show({ message, variant: 'error' });
    };

    context.keymap.layer(() => ({
      mode: 'base',
      priority: 10,
      commands: DIRECTIONS.map((direction) => ({
        id: direction.id,
        title: TITLE,
        group: 'Agent',
        bind: toBinding(context.keymap.shortcuts(direction.command)),
        enabled: onScreen,
        run: () => run(direction.command),
      })),
    }));

    // The palette lists reachable commands in modal mode and closes before running one.
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [
        {
          id: 'sticky-model.agent-cycle.palette',
          title: TITLE,
          group: 'Agent',
          bind: false,
          palette: true,
          enabled: onScreen,
          run: () => run('agent.cycle'),
        },
      ],
    }));
    return cleanup;
  },
});
