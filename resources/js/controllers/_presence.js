// @hotwire-package
import { forgetSnapshotState, rememberSnapshotState } from "./_snapshot.js";

/**
 * Drive an element's open/close lifecycle with CSS motion.
 *
 * State is written to the root and mirrored onto `motionElements` in one write, so presets style the moving
 * parts with compound selectors and a state change restyles only those elements. With `retain`, a closed
 * element stays rendered with its contents skipped by CSS (`content-visibility`), so reopening reuses its
 * style and layout instead of recomputing the whole subtree.
 */
export function createPresence(element, options = {}) {
    const reducedMotion = options.reducedMotion ?? prefersReducedMotion;
    const maxWait = number(options.maxWait, 30_000);
    const stateAttribute = options.stateAttribute ?? "state";
    let retain = options.retain === true && supportsSkippedContent();
    let retentionVerified = false;
    const stateDataAttribute = `data-${stateAttribute.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    rememberSnapshotState(element, { attributes: ["hidden", "inert", "aria-hidden", "data-presence", stateDataAttribute] });
    const motionElements = uniqueElements(element, options.motionElements);
    const stateElements = motionElements;
    const movingParts = stateElements.filter((stateElement) => stateElement !== element);
    // Mirrors carry only the state, for readers such as the identified root of an overlay; never presence or motion.
    const stateMirrors = uniqueElements(element, options.stateMirrors).filter((mirror) => mirror !== element);
    stateMirrors.forEach((mirror) => rememberSnapshotState(mirror, { attributes: [stateDataAttribute] }));
    movingParts.forEach((part) => rememberSnapshotState(part, { attributes: [stateDataAttribute, "data-motion", "data-presence"] }));
    copyMotion();
    let phase = element.hidden || state(element, stateAttribute) !== "open" ? "closed" : "open";
    let styled = phase === "open";
    let generation = 0;
    let operation = null;
    let motionSuppression = null;
    let destroyed = false;

    element.removeAttribute("inert");
    applyStableState(phase === "open");

    function sync(open) {
        if (destroyed) return false;

        invalidate();
        restoreMotion();
        applyStableState(open);
        phase = open ? "open" : "closed";
        if (open) styled = true;

        return true;
    }

    async function open({ beforeEnter, onEnter, immediate = false } = {}) {
        if (destroyed) return false;
        if (phase === "open") return true;

        const current = begin();
        phase = "opening";
        copyMotion();

        if (!styled || beforeEnter) {
            suppressMotion(current);
            writePresence("preparing");
            writeState("closed");
            element.setAttribute("aria-hidden", "true");
            element.hidden = false;
        }

        try {
            // Without preparation the opening stays synchronous, so the state lands in the triggering task.
            if (beforeEnter) {
                const prepared = await prepare(beforeEnter, current.signal);
                if (!isCurrent(current) || prepared === aborted) return false;

                if (prepared === false) {
                    failOpen(current);

                    return false;
                }
            }

            const animate = !immediate && motionEnabled(element, reducedMotion);

            if (animate) {
                // Content shown for the first time has no style to transition from until it is computed.
                if (!styled) forceStyles(motionElements);
                restoreMotion(current);
            } else if (!isMotionSuppressed(current)) {
                suppressMotion(current);
            }

            styled = true;
            writePresence(animate ? "entering" : "instant");
            element.removeAttribute("aria-hidden");
            writeState("open");
            onEnter?.({ signal: current.signal });
            if (!isCurrent(current)) return false;

            if (!animate) {
                forceStyles(motionElements);
                restoreMotion(current);
            }

            const enterMotion = animate ? waitForMotion(motionElements, current.signal, maxWait) : null;
            if (enterMotion && !await enterMotion) return false;
            if (!isCurrent(current)) return false;

            writePresence(null);
            phase = "open";
            finish(current);

            return true;
        } catch (error) {
            if (isCurrent(current)) failOpen(current);

            throw error;
        } finally {
            restoreMotion(current);
        }
    }

    async function close({ immediate = false } = {}) {
        if (destroyed) return false;
        if (phase === "closed") return true;

        const current = begin();
        phase = "closing";
        const animate = !immediate && motionEnabled(element, reducedMotion);
        writePresence(animate ? "leaving" : "instant");
        element.setAttribute("aria-hidden", "true");
        writeState("closed");

        if (animate) {
            const exitMotion = waitForMotion(motionElements, current.signal, maxWait);
            if (exitMotion && !await exitMotion) return false;
        }

        if (!isCurrent(current)) return false;

        applyStableState(false);
        phase = "closed";
        finish(current);

        return true;
    }

    // Compute the retained content's style and layout once, while closed, so the first opening reuses them like any
    // later one. The parts unlock and lock again within the same task, so nothing is ever painted.
    function prewarm() {
        if (destroyed || !retain || phase !== "closed" || movingParts.length === 0) return false;

        movingParts.forEach((part) => { part.dataset.presence = "preparing"; });
        movingParts.forEach((part) => part.getBoundingClientRect());
        movingParts.forEach((part) => { delete part.dataset.presence; });
        styled = true;

        return true;
    }

    function cleanup() {
        if (destroyed) return;

        invalidate();
        restoreMotion();
        destroyed = true;
        applyStableState(false);
        phase = "closed";
    }

    // The opt-out lives on the root; presets read it from the moving parts so it never needs an ancestor selector.
    function copyMotion() {
        const motion = element.dataset.motion;
        if (!motion) return;

        movingParts.forEach((part) => {
            if (part.dataset.motion !== motion) part.dataset.motion = motion;
        });
    }

    // Parts carry the phase too, so the stylesheet can skip them once they settle closed without touching the root.
    function writePresence(value) {
        for (const target of stateElements) {
            if (value === null) delete target.dataset.presence;
            else target.dataset.presence = value;
        }
    }

    function writeState(value) {
        stateElements.forEach((stateElement) => setState(stateElement, stateAttribute, value));
        stateMirrors.forEach((mirror) => setState(mirror, stateAttribute, value));
    }

    function applyStableState(open) {
        writePresence(null);
        writeState(open ? "open" : "closed");

        if (open) {
            element.hidden = false;
            element.removeAttribute("aria-hidden");
        } else if (retain && retainsClosedContent()) {
            element.hidden = false;
            element.setAttribute("aria-hidden", "true");
        } else {
            element.hidden = true;
            element.removeAttribute("aria-hidden");
            styled = false;
        }
    }

    // Retention depends on the stylesheet skipping the closed parts; without that rule they would stay visible.
    // The rule targets the moving parts rather than the root: a top-layer root restyles its whole subtree when its
    // own content-visibility changes.
    function retainsClosedContent() {
        if (retentionVerified) return retain;

        element.hidden = false;
        retentionVerified = true;
        retain = getComputedStyle(movingParts[0] ?? element).contentVisibility === "hidden";

        return retain;
    }

    function begin() {
        invalidate();
        restoreMotion();

        const current = {
            controller: new AbortController(),
            generation,
        };
        operation = current;

        return {
            ...current,
            signal: current.controller.signal,
        };
    }

    function invalidate() {
        generation++;
        operation?.controller.abort();
        operation = null;
    }

    function isCurrent(current) {
        return !destroyed && current.generation === generation && !current.signal.aborted;
    }

    function finish(current) {
        if (operation?.generation === current.generation) operation = null;
    }

    function failOpen(current) {
        applyStableState(false);
        phase = "closed";
        finish(current);
    }

    function suppressMotion(current) {
        restoreMotion();
        const properties = ["transition-property", "animation-name"];
        motionElements.forEach((motionElement) => rememberSnapshotState(motionElement, { styles: properties }));
        const entries = motionElements.map((motionElement) => ({
            animations: new Set(ownAnimations(motionElement)),
            element: motionElement,
            previous: properties.map((property) => ({
                property,
                value: motionElement.style.getPropertyValue(property),
                priority: motionElement.style.getPropertyPriority(property),
            })),
        }));

        entries.forEach(({ element: motionElement }) => {
            properties.forEach((property) => motionElement.style.setProperty(property, "none", "important"));
        });
        motionSuppression = { entries, generation: current.generation };
    }

    function restoreMotion(current = null) {
        if (!motionSuppression) return;
        if (current && motionSuppression.generation !== current.generation) return;

        const { entries } = motionSuppression;
        motionSuppression = null;
        entries.forEach(({ animations, element: motionElement, previous }) => {
            forgetSnapshotState(motionElement, { styles: previous.map(({ property }) => property) });
            previous.forEach(({ property, value, priority }) => {
                if (value) {
                    motionElement.style.setProperty(property, value, priority);
                } else {
                    motionElement.style.removeProperty(property);
                }
            });
            ownAnimations(motionElement).forEach((animation) => {
                if (!animations.has(animation) && isCssMotion(animation, motionElement)) animation.cancel?.();
            });
        });
    }

    function isMotionSuppressed(current) {
        return motionSuppression?.generation === current.generation;
    }

    return {
        get isPresent() { return phase !== "closed"; },
        get retains() { return retain; },
        get phase() { return phase; },
        sync,
        open,
        close,
        prewarm,
        cleanup,
    };
}

const aborted = Symbol("aborted");

async function prepare(beforeEnter, signal) {
    if (!beforeEnter) return true;

    return abortable(Promise.resolve().then(() => signal.aborted ? aborted : beforeEnter({ signal })), signal);
}


function state(element, attribute) {
    return element.dataset[attribute];
}

function setState(element, attribute, value) {
    element.dataset[attribute] = value;
}


function supportsSkippedContent() {
    return globalThis.CSS?.supports?.("content-visibility", "hidden") === true;
}

function motionEnabled(element, reducedMotion) {
    return element.dataset.motion !== "none" && !reducedMotion();
}

function prefersReducedMotion() {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

function waitForMotion(elements, signal, maxWait) {
    forceStyles(elements);

    const animations = ownFiniteAnimations(elements);
    const durationFromStyles = elements.reduce((longest, element) => Math.max(longest, motionDuration(element)), 0);
    if (animations.length > 0) {
        const duration = Math.min(maxWait, Math.max(animationEndTime(animations), durationFromStyles, 0) + 50);
        const finished = Promise.allSettled(animations.map(({ animation }) => animation.finished));

        return waitForSettlement(finished, duration, signal);
    }

    const duration = Math.min(maxWait, durationFromStyles);
    if (duration <= 0) return null;

    return waitForSettlement(null, duration, signal);
}

function ownFiniteAnimations(elements) {
    return elements.flatMap((element) => ownAnimations(element)
        .filter((animation) => {
            if (!animation?.finished || animation.playState === "finished") return false;

            const endTime = animation.effect?.getComputedTiming?.().endTime;

            return endTime !== Infinity;
        })
        .map((animation) => ({ animation, element })));
}

function ownAnimations(element) {
    if (typeof element.getAnimations !== "function") return [];

    return element.getAnimations({ subtree: false });
}

function isCssMotion(animation, element) {
    const view = element.ownerDocument?.defaultView;

    return Boolean(
        (view?.CSSAnimation && animation instanceof view.CSSAnimation) ||
        (view?.CSSTransition && animation instanceof view.CSSTransition) ||
        typeof animation.animationName === "string" ||
        typeof animation.transitionProperty === "string",
    );
}

function animationEndTime(animations) {
    return animations.reduce((longest, { animation }) => {
        const endTime = animation.effect?.getComputedTiming?.().endTime;

        return Number.isFinite(endTime) ? Math.max(longest, endTime) : longest;
    }, 0);
}

function motionDuration(element) {
    const style = getComputedStyle(element);
    const transition = longestTimeline(style.transitionDuration, style.transitionDelay);
    const animation = longestTimeline(
        style.animationDuration,
        style.animationDelay,
        style.animationIterationCount,
        style.animationName,
    );

    return Math.max(transition, animation);
}

function longestTimeline(durations, delays, iterations = "1", names = "") {
    const durationList = list(durations).map(time);
    const delayList = list(delays).map(time);
    const iterationList = list(iterations).map((value) => value === "infinite" ? Infinity : number(value, 1));
    const nameList = list(names);
    const count = Math.max(durationList.length, delayList.length, iterationList.length, nameList.length, 1);
    let longest = 0;

    for (let index = 0; index < count; index++) {
        if (nameList.length > 0 && nameList[index % nameList.length] === "none") continue;

        const iteration = iterationList[index % iterationList.length] ?? 1;
        if (!Number.isFinite(iteration)) continue;

        const duration = durationList[index % durationList.length] ?? 0;
        const delay = delayList[index % delayList.length] ?? 0;
        longest = Math.max(longest, Math.max(0, duration * iteration + delay));
    }

    return longest;
}

function list(value) {
    return String(value ?? "").split(",").map((part) => part.trim()).filter(Boolean);
}

function time(value) {
    if (!value) return 0;

    const parsed = parseFloat(value);
    if (!Number.isFinite(parsed)) return 0;

    return value.endsWith("ms") ? parsed : parsed * 1000;
}

function number(value, fallback) {
    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : fallback;
}

function forceStyles(elements) {
    elements.forEach(forceStyle);
}

function forceStyle(element) {
    void getComputedStyle(element).opacity;
}

function uniqueElements(element, additional) {
    const elements = Array.isArray(additional) ? additional : [];

    return [...new Set([element, ...elements].filter(Boolean))];
}

function nextFrame(signal) {
    if (signal.aborted) return Promise.resolve(false);

    return new Promise((resolve) => {
        let frame = null;
        const abort = () => {
            if (frame !== null) cancelAnimationFrame(frame);
            resolve(false);
        };

        signal.addEventListener("abort", abort, { once: true });
        frame = requestAnimationFrame(() => {
            signal.removeEventListener("abort", abort);
            resolve(!signal.aborted);
        });
    });
}

function abortable(promise, signal) {
    if (signal.aborted) return Promise.resolve(aborted);

    return new Promise((resolve, reject) => {
        const abort = () => resolve(aborted);
        signal.addEventListener("abort", abort, { once: true });

        promise.then(
            (value) => {
                signal.removeEventListener("abort", abort);
                resolve(value);
            },
            (error) => {
                signal.removeEventListener("abort", abort);
                reject(error);
            },
        );
    });
}

function waitForSettlement(promise, duration, signal) {
    if (signal.aborted) return Promise.resolve(false);

    return new Promise((resolve) => {
        let settled = false;
        const finish = (completed) => {
            if (settled) return;

            settled = true;
            clearTimeout(timer);
            signal.removeEventListener("abort", abort);
            resolve(completed);
        };
        const abort = () => finish(false);
        const timer = setTimeout(() => finish(true), duration);

        signal.addEventListener("abort", abort, { once: true });
        promise?.then(() => finish(true), () => finish(true));
    });
}
