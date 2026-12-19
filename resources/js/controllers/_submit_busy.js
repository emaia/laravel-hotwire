// @hotwire-package
// Mark the button that submits a Turbo form, so its busy state is styled on the button itself.

const BUSY = "data-busy";
const LAYOUT = "data-busy-layout";
const DELAY = "data-busy-delay";
const installedDocuments = new WeakSet();

/**
 * Mark the submitter of each Turbo form submission with `data-busy` until the submission ends.
 *
 * Turbo reports the submitter, including one outside its form (`form="id"`), so no state has to be inferred from the
 * form's `aria-busy` or the button's `disabled`. Only buttons rendered with `busy` opt in; a `data-busy-delay` on the
 * button postpones the mark, and with it the whole swap, for submissions that finish sooner.
 */
export function installSubmitBusy(document) {
    if (installedDocuments.has(document)) return;
    installedDocuments.add(document);

    const pending = new Map();

    const release = (submitter) => {
        clearTimeout(pending.get(submitter));
        pending.delete(submitter);
        submitter.removeAttribute(BUSY);
    };

    document.addEventListener("turbo:submit-start", (event) => {
        const submitter = event.detail?.formSubmission?.submitter;
        if (!submitter?.hasAttribute?.(LAYOUT)) return;

        release(submitter);
        const delay = Number.parseInt(submitter.getAttribute(DELAY) ?? "", 10);
        if (delay > 0) {
            pending.set(submitter, setTimeout(() => {
                if (pending.has(submitter) && submitter.isConnected) submitter.setAttribute(BUSY, "");
            }, delay));
        } else {
            pending.set(submitter, null);
            submitter.setAttribute(BUSY, "");
        }
    });

    document.addEventListener("turbo:submit-end", (event) => {
        const submitter = event.detail?.formSubmission?.submitter;
        if (submitter && pending.has(submitter)) release(submitter);
    });

    // Server HTML never carries the mark, so a morph during the request would end the busy state early.
    document.addEventListener("turbo:before-morph-attribute", (event) => {
        if (event.detail?.attributeName === BUSY && pending.has(event.target)) event.preventDefault();
    });

    // A cached page must not restore a spinning button, and a submitter replaced while its request ran never gets
    // the submit-end that would release it.
    document.addEventListener("turbo:before-cache", () => {
        for (const submitter of [...pending.keys()]) release(submitter);
    });
    document.addEventListener("turbo:load", () => {
        for (const submitter of [...pending.keys()]) {
            if (!submitter.isConnected) release(submitter);
        }
    });
}
