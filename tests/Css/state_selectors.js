// Find selectors that make a state change restyle a whole subtree.
//
// Chrome keys style invalidation by attribute name. A rule such as `[data-state="open"] > [data-slot="x"]`
// registers `data-slot` as a descendant feature of `data-state`, so changing `data-state` on any element
// restyles every descendant that carries `data-slot` — in a form, nearly every control. State attributes must
// therefore only appear in the compound that is styled, never before a combinator, inside `:has()`, or in a
// nested selector that does either.

export const STATE_ATTRIBUTES = ["data-state", "data-mobile-state", "data-presence", "data-motion"];

const statePattern = new RegExp(`\\[\\s*(?:${STATE_ATTRIBUTES.join("|")})(?=[\\s\\]=~|^$*])`);

export function stateSelectorViolations(css) {
    return [...new Set(selectorsOf(css).filter(violates))];
}

function violates(selector) {
    const compounds = splitTopLevel(selector, isCombinatorAt).map((part) => part.trim()).filter(Boolean);

    return compounds.some((compound, index) => {
        if (index < compounds.length - 1 && statePattern.test(compound)) return true;

        return functionalArguments(compound).some(({ name, argument }) =>
            name === "has" ? statePattern.test(argument) : splitTopLevel(argument, isCommaAt).some(violates));
    });
}

function selectorsOf(css) {
    const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [];
    let prelude = "";
    let quote = null;

    for (const character of source) {
        if (quote) {
            prelude += character;
            if (character === quote) quote = null;
            continue;
        }
        if (character === '"' || character === "'") {
            quote = character;
            prelude += character;
            continue;
        }
        if (character === "{") {
            const text = prelude.trim();
            if (text && !text.startsWith("@") && !/^(?:from|to|\d+%)/.test(text)) {
                selectors.push(...splitTopLevel(text, isCommaAt).map((selector) => selector.trim()).filter(Boolean));
            }
            prelude = "";
            continue;
        }
        if (character === "}" || character === ";") {
            prelude = "";
            continue;
        }
        prelude += character;
    }

    return selectors;
}

function isCommaAt(text, index) {
    return text[index] === "," ? 1 : 0;
}

function isCombinatorAt(text, index) {
    if (!/[\s>+~]/.test(text[index])) return 0;

    let end = index;
    while (end < text.length && /[\s>+~]/.test(text[end])) end++;

    return end - index;
}

function splitTopLevel(text, separatorAt) {
    const parts = [];
    let depth = 0;
    let quote = null;
    let start = 0;

    for (let index = 0; index < text.length; index++) {
        const character = text[index];

        if (quote) {
            if (character === "\\") index++;
            else if (character === quote) quote = null;
            continue;
        }
        if (character === "\\") {
            index++;
            continue;
        }
        if (character === '"' || character === "'") quote = character;
        else if (character === "(" || character === "[") depth++;
        else if (character === ")" || character === "]") depth--;
        else if (depth === 0) {
            const length = separatorAt(text, index);
            if (length > 0) {
                parts.push(text.slice(start, index));
                index += length - 1;
                start = index + 1;
            }
        }
    }

    parts.push(text.slice(start));

    return parts;
}

function functionalArguments(compound) {
    const found = [];
    const pattern = /:(is|where|not|has|matches|-webkit-any)\(/g;
    let match;

    while ((match = pattern.exec(compound))) {
        let depth = 1;
        let index = pattern.lastIndex;

        for (; index < compound.length && depth > 0; index++) {
            if (compound[index] === "(") depth++;
            else if (compound[index] === ")") depth--;
        }

        found.push({ name: match[1], argument: compound.slice(pattern.lastIndex, index - 1) });
        pattern.lastIndex = index;
    }

    return found;
}

// Inherited properties changed with a state on a large container restyle every descendant on each change.
export const INHERITED_PROPERTIES = [
    "pointer-events", "visibility", "interactivity", "color", "cursor", "direction",
    "font", "font-size", "font-weight", "font-family", "line-height", "letter-spacing", "white-space",
];

/** List `selector { property }` pairs where a state-keyed rule on one of the slots sets an inherited property. */
export function inheritedStateDeclarations(css, slots) {
    const slotPattern = new RegExp(`\\[data-slot=["']?(?:${slots.join("|")})["']?\\]`);
    const found = [];

    for (const { selector, declarations } of rulesOf(css)) {
        for (const single of splitTopLevel(selector, isCommaAt).map((part) => part.trim())) {
            const compounds = splitTopLevel(single, isCombinatorAt).map((part) => part.trim()).filter(Boolean);
            const subject = compounds.at(-1) ?? "";
            if (!slotPattern.test(subject) || !statePattern.test(subject)) continue;

            for (const property of declaredProperties(declarations)) {
                if (INHERITED_PROPERTIES.includes(property)) found.push(`${single} { ${property} }`);
            }
        }
    }

    return [...new Set(found)];
}

function rulesOf(css) {
    const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [];
    let prelude = "";
    let index = 0;

    while (index < source.length) {
        const character = source[index];

        if (character === "{") {
            const text = prelude.trim();
            prelude = "";
            if (text.startsWith("@") || /^(?:from|to|\d+%)/.test(text)) {
                index++;
                continue;
            }

            let depth = 1;
            let end = index + 1;
            while (end < source.length && depth > 0) {
                if (source[end] === "{") depth++;
                else if (source[end] === "}") depth--;
                end++;
            }
            rules.push({ selector: text, declarations: source.slice(index + 1, end - 1) });
            index = end;
            continue;
        }
        if (character === "}" || character === ";") prelude = "";
        else prelude += character;
        index++;
    }

    return rules;
}

function declaredProperties(declarations) {
    return declarations.split(";").map((declaration) => declaration.split(":")[0].trim().toLowerCase()).filter(Boolean);
}
