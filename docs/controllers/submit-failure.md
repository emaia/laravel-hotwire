# Submit Failure

Shows an element when a Turbo form submission ends without an answer the page can show: no network, a timeout, an
error response without a page, or, for a form that targets a Turbo Frame, a page without that frame that the app does not
handle through `turbo:frame-missing`. Use it through [`hw:form.failure`](../components/form.md#when-a-submission-fails), which
renders this markup with an Alert.

**Identifier:** `submit-failure`

```html
<form action="/contact" method="post">
    ...
    <div data-controller="submit-failure" role="alert" hidden>
        Could not send. Check your connection and try again.
    </div>
    <button type="submit">Send</button>
</form>
```

The element must sit inside the form. It is shown with the `hidden` attribute removed and hidden again when the form is
sent again. It stays hidden when the submission succeeds and when Turbo renders the answer, such as the form with its
validation errors or the server's error page. A submission cancelled by a newer one does not count as a failure.

## Events

| Event | Detail | When |
| --- | --- | --- |
| `submit-failure:failed` | `fetchResponse`, `error` | The element was shown. `fetchResponse` is `null` when no response arrived. |
