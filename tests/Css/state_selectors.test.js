import { describe, expect, test } from "bun:test";
import { inheritedStateDeclarations, stateSelectorViolations } from "./state_selectors.js";

describe("stateSelectorViolations", () => {
    test("accepts state on the styled compound", () => {
        const css = `
            [data-slot="sheet-content"][data-state="open"] { opacity: 1 }
            [data-slot="sidebar"]:not([data-state="collapsed"]) { width: 16rem }
            :is([data-slot="tooltip"], [data-slot="popover-content"]):is([data-presence="instant"]) { transition: none }
            [data-slot="sheet-overlay"] > [data-slot="sheet-content"][data-state="closed"] { opacity: 0 }
        `;

        expect(stateSelectorViolations(css)).toEqual([]);
    });

    test("rejects state before a combinator, including inside nested selectors", () => {
        const css = `
            [data-slot="sheet-overlay"][data-state="open"] > [data-slot="sheet-content"] { opacity: 1 }
            [data-slot="sidebar"][data-state="collapsed"] [data-slot="sidebar-rail"] { display: none }
            .card:is(:where(.group)[data-state="open"] *) { color: red }
            :is([data-slot="modal-overlay"]):is([data-motion="none"]) ~ [data-slot="x"] { transition: none }
        `;

        expect(stateSelectorViolations(css)).toEqual([
            '[data-slot="sheet-overlay"][data-state="open"] > [data-slot="sheet-content"]',
            '[data-slot="sidebar"][data-state="collapsed"] [data-slot="sidebar-rail"]',
            '.card:is(:where(.group)[data-state="open"] *)',
            ':is([data-slot="modal-overlay"]):is([data-motion="none"]) ~ [data-slot="x"]',
        ]);
    });

    test("rejects state inside :has()", () => {
        expect(stateSelectorViolations('body:has([data-slot="modal-overlay"][data-state="open"]) { overflow: hidden }'))
            .toEqual(['body:has([data-slot="modal-overlay"][data-state="open"])']);
    });

    test("ignores at-rule preludes, keyframes and declarations that mention state", () => {
        const css = `
            @media (min-width: 40rem) { [data-slot="x"][data-state="open"] { width: 1rem } }
            @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
            [data-slot="x"] { --label: "[data-state] > y"; }
        `;

        expect(stateSelectorViolations(css)).toEqual([]);
    });
});

describe("inheritedStateDeclarations", () => {
    test("reports inherited properties that a state changes on a listed slot", () => {
        const css = `
            [data-slot="sheet-overlay"][data-state="open"] { pointer-events: auto; }
            [data-slot="sheet-content"][data-state="closed"] { opacity: 0; translate: 2.5rem 0; }
            [data-slot="sheet-content"] { pointer-events: auto; }
            [data-slot="tooltip"][data-state="open"] { visibility: visible; }
        `;

        expect(inheritedStateDeclarations(css, ["sheet-overlay", "sheet-content"]))
            .toEqual(['[data-slot="sheet-overlay"][data-state="open"] { pointer-events }']);
    });
});
