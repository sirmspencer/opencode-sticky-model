// OpenCode formats shortcuts for display. Map the renamed keys back to names a keymap binding accepts.
const KEY_NAMES = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right', pgup: 'pageup', pgdn: 'pagedown', del: 'delete' };

/**
 * Converts formatted shortcuts, such as `keymap.shortcuts('agent.cycle')`, into a binding string. Returns `false` when
 * there are none, which leaves the command unbound.
 */
export function toBinding(shortcuts) {
  const bindings = (shortcuts ?? [])
    .map((shortcut) =>
      shortcut
        .split(' ')
        .map((stroke) => stroke.split('+').map((part) => KEY_NAMES[part] ?? part).join('+'))
        .join(' '),
    )
    .filter((binding) => binding.trim() !== '');
  return bindings.length ? bindings.join(',') : false;
}
