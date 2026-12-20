// @hotwire-package

export function frameEventAffects(element, event, associatedFrameId = null) {
    const frame = event?.target;
    if (!frame || frame.tagName !== "TURBO-FRAME") return false;

    return frame.id === associatedFrameId
        || frame === element
        || frame.contains(element)
        || element.contains(frame);
}

export function submissionFrameId(form, event) {
    const submitter = event?.detail?.formSubmission?.submitter ?? event?.detail?.submitter;
    const containingFrame = form?.closest?.("turbo-frame");
    const target = submitter?.getAttribute?.("data-turbo-frame")
        || form?.getAttribute?.("data-turbo-frame")
        || containingFrame?.getAttribute?.("target")
        || containingFrame?.id
        || null;

    return target && target !== "_top" ? target : null;
}

/** Return the id of the frame a Turbo fetch event loads, or null for prefetches and requests outside a frame. */
export function fetchedFrameId(event) {
    const headers = event?.detail?.fetchOptions?.headers ?? event?.detail?.request?.fetchOptions?.headers;
    const purpose = String(headerValue(headers, "x-sec-purpose") ?? "").split(";")[0].trim().toLowerCase();
    if (purpose === "prefetch") return null;

    return headerValue(headers, "turbo-frame") ?? null;
}

function headerValue(headers, name) {
    if (!headers) return undefined;
    if (typeof Headers !== "undefined" && headers instanceof Headers) return headers.get(name) ?? undefined;

    const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === name);

    return key === undefined ? undefined : headers[key];
}
