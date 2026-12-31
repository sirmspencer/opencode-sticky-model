// Switches agents, then brings back the model and variant that were selected before the switch.
//
// The plugin API cannot select a model by name, so the model is restored by stepping through OpenCode's recent-models
// list with `model.cycle_recent`. That list is finite and the command wraps around, so seeing a model twice means the
// original is not in it.

const idOf = (model) => `${model.providerID}/${model.modelID}`;
const isModel = (model) => Boolean(model?.providerID && model?.modelID);

/**
 * @param {string} command The OpenCode agent command to run, such as `agent.cycle` or `agent.cycle.reverse`.
 * @param {{
 *   current: () => { providerID: string, modelID: string, variant?: string } | undefined,
 *   canDispatch: (id: string) => boolean,
 *   dispatch: (id: string) => void,
 *   setVariant: (variant: string | undefined) => boolean,
 * }} ops OpenCode operations. Dispatch must apply synchronously.
 */
export function switchAgentKeepingModel(command, ops) {
  try {
    const before = ops.current();
    if (!isModel(before)) return { status: 'no-model' };
    const target = { providerID: before.providerID, modelID: before.modelID };
    if (!ops.canDispatch(command)) return { status: 'agent-unavailable' };

    ops.dispatch(command);

    const visited = new Set();
    let selected = ops.current();
    while (!isModel(selected) || idOf(selected) !== idOf(target)) {
      if (!isModel(selected)) return { status: 'failed' };
      if (visited.has(idOf(selected))) return { status: 'not-recent', model: target };
      visited.add(idOf(selected));
      ops.dispatch('model.cycle_recent');
      selected = ops.current();
    }

    if (selected.variant === before.variant) return { status: 'restored' };
    if (ops.setVariant(before.variant) !== true) return { status: 'failed' };
    // Confirm rather than trust the setter.
    const after = ops.current();
    return isModel(after) && idOf(after) === idOf(target) && after.variant === before.variant
      ? { status: 'restored' }
      : { status: 'failed' };
  } catch {
    return { status: 'failed' };
  }
}
