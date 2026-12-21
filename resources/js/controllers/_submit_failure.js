// @hotwire-package
import { submissionFrameId } from "./_frame_events.js";

/**
 * Call `onFailure` when a Turbo form submission gets no answer it can render: no network, a timeout, an error response
 * without HTML, a body that fails to read, or, for a form that targets a Turbo Frame, a page without that frame that the
 * app leaves to Turbo. A submission Turbo cancels for a newer one does not count.
 *
 * Listens on `root`, a form or the document, for the forms `accepts` returns true for. Returns the cleanup.
 */
export function watchSubmitFailures(root, { accepts = () => true, onStart = () => {}, onFailure }) {
    const document = root.ownerDocument ?? root;
    const submissions = new Map();

    const formOf = (event) => (event.target?.tagName === "FORM" && accepts(event.target) ? event.target : null);

    const onSubmitStart = (event) => {
        const form = formOf(event);
        if (!form) return;

        submissions.set(form, {
            submission: event.detail?.formSubmission ?? null,
            frameId: submissionFrameId(form, event),
            pendingFrame: null,
        });
        onStart(form);
    };

    const onSubmitEnd = (event) => {
        const form = formOf(event);
        if (!form) return;

        const state = submissions.get(form) ?? { submission: null, frameId: submissionFrameId(form, event), pendingFrame: null };
        const detail = event.detail ?? {};
        const submission = detail.formSubmission ?? null;
        if (state.submission && submission && submission !== state.submission) return;
        // Turbo ends a submission it cancelled, for a newer one or a visit, without a result. After a visit the form
        // has left the page, and the permanent toaster would otherwise hold it for the rest of the session.
        if (!("success" in detail) && !detail.fetchResponse && !detail.error) {
            submissions.delete(form);

            return;
        }

        state.submission = null;
        submissions.set(form, state);
        void settle(form, state, detail);
    };

    // A newer submission of the same form replaces its state.
    const current = (form, state) => submissions.get(form) === state;

    const settle = async (form, state, detail) => {
        if (detail.success) {
            submissions.delete(form);

            return;
        }

        if (state.frameId && detail.fetchResponse?.isHTML) state.pendingFrame = { frameId: state.frameId, detail };

        let html = null;
        try {
            html = detail.fetchResponse?.isHTML ? await detail.fetchResponse.responseHTML : null;
        } catch {
            // A body cut off after the headers left nothing to render, as with no network.
        }
        if (!current(form, state)) return;

        if (!html) {
            submissions.delete(form);
            fail(form, detail);
        } else if (!state.pendingFrame) {
            submissions.delete(form);
        }
    };

    const fail = (form, { fetchResponse, error }) => {
        onFailure(form, { fetchResponse: fetchResponse ?? null, error: error ?? null });
    };

    // Turbo renders nothing for a frame response without the frame unless the app takes over turbo:frame-missing.
    const onFrameMissing = (event) => {
        for (const [form, state] of submissions) {
            if (!state.pendingFrame || event.target?.id !== state.pendingFrame.frameId) continue;

            const pending = state.pendingFrame;
            submissions.delete(form);
            queueMicrotask(() => {
                if (!event.defaultPrevented && !submissions.has(form)) fail(form, pending.detail);
            });
        }
    };

    const onFrameRender = (event) => {
        for (const [form, state] of submissions) {
            if (state.pendingFrame && event.target?.id === state.pendingFrame.frameId) submissions.delete(form);
        }
    };

    root.addEventListener("turbo:submit-start", onSubmitStart);
    root.addEventListener("turbo:submit-end", onSubmitEnd);
    document.addEventListener("turbo:frame-missing", onFrameMissing);
    document.addEventListener("turbo:frame-render", onFrameRender);

    return () => {
        root.removeEventListener("turbo:submit-start", onSubmitStart);
        root.removeEventListener("turbo:submit-end", onSubmitEnd);
        document.removeEventListener("turbo:frame-missing", onFrameMissing);
        document.removeEventListener("turbo:frame-render", onFrameRender);
        submissions.clear();
    };
}
