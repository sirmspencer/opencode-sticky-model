import assert from 'node:assert/strict';
import test from 'node:test';
import { switchAgentKeepingModel } from './memory-switch.js';

const model = (modelID, variant) => ({ providerID: 'p', modelID, ...(variant ? { variant } : {}) });

/**
 * Simulates OpenCode: each agent has a model, switching agents selects that agent's model, and `model.cycle_recent`
 * moves to the entry after the current model in the recent list, wrapping, or to the first entry when the current
 * model is not in the list.
 */
function opencode({ agents, recent = [], available = true, acceptVariant = true, fail } = {}) {
  const state = { agent: 0, selected: { ...agents[0] }, calls: [], variants: [] };
  const ops = {
    current: () => {
      if (fail === 'current') throw new Error('boom');
      return state.selected;
    },
    canDispatch: () => available,
    dispatch(id) {
      state.calls.push(id);
      if (fail === id) throw new Error('boom');
      if (id === 'agent.cycle' || id === 'agent.cycle.reverse') {
        const step = id === 'agent.cycle' ? 1 : -1;
        state.agent = (state.agent + step + agents.length) % agents.length;
        state.selected = { ...agents[state.agent] };
      } else if (id === 'model.cycle_recent') {
        if (!recent.length) return;
        const index = recent.findIndex((item) => item.modelID === state.selected.modelID);
        state.selected = { ...recent[(index + 1) % recent.length] };
      }
    },
    setVariant(variant) {
      state.variants.push(variant);
      if (!acceptVariant) return false;
      state.selected = { ...state.selected, variant };
      return true;
    },
  };
  const cycles = () => state.calls.filter((id) => id === 'model.cycle_recent').length;
  return { ops, state, cycles };
}

test('nothing to restore when the next agent already uses the model', () => {
  const { ops, state, cycles } = opencode({ agents: [model('a'), model('a')] });
  assert.deepEqual(switchAgentKeepingModel('agent.cycle', ops), { status: 'restored' });
  assert.equal(state.agent, 1);
  assert.equal(cycles(), 0);
});

test('cycles recent models until the original is selected', () => {
  const { ops, state, cycles } = opencode({ agents: [model('a'), model('b')], recent: [model('b'), model('c'), model('a')] });
  assert.equal(switchAgentKeepingModel('agent.cycle', ops).status, 'restored');
  assert.equal(state.agent, 1);
  assert.equal(state.selected.modelID, 'a');
  assert.equal(cycles(), 2);
});

test('restores the original variant', () => {
  const { ops, state } = opencode({ agents: [model('a', 'high'), model('b')], recent: [model('b'), model('a', 'low')] });
  assert.equal(switchAgentKeepingModel('agent.cycle', ops).status, 'restored');
  assert.deepEqual(state.selected, model('a', 'high'));
  assert.deepEqual(state.variants, ['high']);
});

test('runs the given agent command', () => {
  const { ops, state } = opencode({ agents: [model('a'), model('b'), model('c')], recent: [model('a')] });
  assert.equal(switchAgentKeepingModel('agent.cycle.reverse', ops).status, 'restored');
  assert.equal(state.agent, 2);
  assert.equal(state.calls[0], 'agent.cycle.reverse');
});

test('finds a model deep in a long recent list', () => {
  const recent = Array.from({ length: 30 }, (_, i) => model(`m${i}`));
  const { ops, cycles } = opencode({ agents: [model('m29'), model('other')], recent });
  assert.equal(switchAgentKeepingModel('agent.cycle', ops).status, 'restored');
  assert.equal(cycles(), 30);
});

test('reports a model missing from the recent list after one lap', () => {
  const { ops, state, cycles } = opencode({ agents: [model('a'), model('b')], recent: [model('b'), model('c')] });
  assert.deepEqual(switchAgentKeepingModel('agent.cycle', ops), { status: 'not-recent', model: { providerID: 'p', modelID: 'a' } });
  assert.equal(state.agent, 1);
  assert.equal(cycles(), 2);
});

test('reports a missing model when the recent list is empty', () => {
  const { ops, state, cycles } = opencode({ agents: [model('a'), model('b')] });
  assert.equal(switchAgentKeepingModel('agent.cycle', ops).status, 'not-recent');
  assert.equal(state.selected.modelID, 'b');
  assert.equal(cycles(), 1);
});

test('does nothing without a selected model', () => {
  const { ops, state } = opencode({ agents: [undefined, model('b')] });
  assert.deepEqual(switchAgentKeepingModel('agent.cycle', ops), { status: 'no-model' });
  assert.deepEqual(state.calls, []);
});

test('does nothing when the agent command is unavailable', () => {
  const { ops, state } = opencode({ agents: [model('a'), model('b')], available: false });
  assert.deepEqual(switchAgentKeepingModel('agent.cycle', ops), { status: 'agent-unavailable' });
  assert.deepEqual(state.calls, []);
});

test('fails when the variant cannot be restored', () => {
  const { ops } = opencode({ agents: [model('a', 'high'), model('a', 'low')], acceptVariant: false });
  assert.equal(switchAgentKeepingModel('agent.cycle', ops).status, 'failed');
});

test('fails without throwing when an operation throws', () => {
  for (const fail of ['current', 'agent.cycle', 'model.cycle_recent']) {
    const { ops } = opencode({ agents: [model('a'), model('b')], recent: [model('a')], fail });
    assert.deepEqual(switchAgentKeepingModel('agent.cycle', ops), { status: 'failed' });
  }
});
