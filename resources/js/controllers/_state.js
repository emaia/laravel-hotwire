// @hotwire-package

/**
 * Write a state onto an element and onto the parts that presets style by it.
 *
 * Presets select a state on the styled element itself, never through an ancestor: a state attribute before a
 * combinator makes every change restyle the whole subtree.
 */
export function writeState(element, value, parts = [], attribute = "state") {
    for (const target of [element, ...parts]) {
        if (!target) continue;
        if (value === null || value === undefined) delete target.dataset[attribute];
        else target.dataset[attribute] = value;
    }
}
