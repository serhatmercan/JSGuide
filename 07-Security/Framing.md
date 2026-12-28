# Framing

## What it is

Pages can contain other pages (`<iframe>`) and open other pages in a window. Both create a connection between websites
that do not trust each other. It can be misused in both directions:

- **Clickjacking:** a foreign page shows your page in an invisible frame above its own button. The user clicks "Win"
  and presses "Delete" on your page, with the login that is already there.
- **Messages:** a foreign window sends your page a message, or receives one that was meant for somebody else.
- **The opener:** a page that you open can send your page to another address.

## When to use it

- Every page with a login or a button that changes something: decide who may put it in a frame. The usual answer is
  nobody.
- You show foreign or user-made content in a frame: `sandbox`.
- Two origins have to exchange data, for example a payment page: `postMessage` with checks on both sides.
- You open foreign pages, or other pages open yours: `noopener` and `Cross-Origin-Opener-Policy` (COOP).

## How it works

**Forbid the frame.** The answer of the framed page contains the header, and the browser refuses to show it:

```http
Content-Security-Policy: frame-ancestors 'none'
X-Frame-Options: DENY
```

`frame-ancestors` takes a list of origins and checks *every* page above the frame, up to the top. If it is there, the
browser ignores `X-Frame-Options`. The second header is only for very old browsers.

**Lock the frame.** `sandbox` without a value forbids scripts, forms, windows and more, and gives the content an origin
of its own that matches nothing. Each keyword gives something back: `sandbox="allow-scripts"` lets scripts run, but
without access to your page, cookies or storage.

**Check both ends of a message.**

```js
oFrame.contentWindow.postMessage({ Amount: 20 }, "https://pay.example");  // only this origin receives it

window.addEventListener("message", (oEvent) => {
    if (oEvent.origin !== "https://pay.example" || oEvent.source !== oFrame.contentWindow) {
        return;
    }
    showReceipt(String(oEvent.data?.Receipt ?? ""));  // data stays data: no HTML, no code
});
```

**Cut the connection between windows.** A link with `target="_blank"` gives the new page no `window.opener`, but
`window.open()` does. With COOP `same-origin` a window of another origin gets no reference in either direction.

**Defences:**

| Defence | Against | What it does not stop |
|---|---|---|
| `frame-ancestors` | your page in a foreign frame | attacks with a second window instead of a frame; an XSS hole on an allowed origin |
| `X-Frame-Options` | the same, only `DENY` and `SAMEORIGIN` | the same; it cannot allow a certain foreign origin |
| `SameSite` cookies | the login inside a foreign frame | the frame itself; pages without a login; frames on a subdomain of the same site |
| `sandbox` | content that you put in a frame | a visit to the same address without the frame |
| check of `origin` | messages from foreign windows | wrong data from a hacked partner: check the content too |
| exact target origin | a message to the wrong receiver | what the right receiver does with it |
| COOP | access between windows of different origins | frames; requests with the user's cookies |
| confirm on a second page or with the password | the single stolen click | several clicks, if the attacker can guide them |

**Own test** with two servers on `127.0.0.1` with different ports, so two origins (Chrome 159, 2026-12-25):

| The framed page sends | Frame on another origin | Frame on the same origin |
|---|---|---|
| no header | shown | shown |
| `frame-ancestors 'none'` | blocked | blocked |
| `frame-ancestors 'self'` | blocked | shown |
| `frame-ancestors 'none'` in a `<meta>` element | **shown** | **shown** |
| `frame-ancestors 'none'` in the report-only header | **shown** | **shown** |
| `default-src 'none'` without `frame-ancestors` | **shown** | **shown** |
| `X-Frame-Options: DENY` | blocked | blocked |
| `X-Frame-Options: SAMEORIGIN` | blocked | shown |
| `X-Frame-Options: ALLOW-FROM` with the origin | **shown** | **shown** |
| `X-Frame-Options: DENY` in a `<meta>` element | **shown** | **shown** |
| `DENY`, and `frame-ancestors` with the other origin | shown | blocked |

| Test | Result |
|---|---|
| click on a button below a transparent frame, no header | the button in the framed page was pressed, the visible one was not |
| your page in a frame of your page in a foreign page, `'self'` or `SAMEORIGIN` | blocked: every page above counts |
| `sandbox="allow-scripts"` | `origin` is `"null"`; storage and the parent page: `SecurityError` |
| `sandbox="allow-scripts allow-same-origin"`, page of the same origin | the page removed the attribute, loaded again and was free |
| the same with a page of another origin | could not reach the attribute |
| receiver without a check | took the message of the foreign and of the sandboxed frame |
| receiver that compares `origin` | took only the message of the expected origin |
| the frame has moved to another origin; message with `"*"` | the other origin received it; with the exact origin nobody did |
| page opened with `window.open()` | could send the opener to another address |
| COOP `same-origin` on the opener | `opener` is `null`, and for the opener the window counts as closed |

## Trade-offs

- **Nobody or a list:** `'none'` is right for nearly all pages. If partners embed one page, send the list only for that
  page, and leave everything out of it that a single click can damage.
- **COOP `same-origin` or `same-origin-allow-popups`:** the first also cuts the windows of a login or payment provider
  that answer with `postMessage`. The second keeps the windows that you open yourself.
- **Sandbox or own domain:** the sandbox protects only inside the frame. Serve user-made files also from a separate
  domain, so that a direct visit does not run them in your origin.
- **Script against frames:** old pages compare `top` and `self`. The foreign page can switch such scripts off, for
  example with `sandbox`. Use the header.

## Common mistakes

- **`frame-ancestors` in a `<meta>` element.** It is ignored there, like `X-Frame-Options`.
- **`ALLOW-FROM`.** Browsers treat the header as missing, so everybody may show the page. Use `frame-ancestors`.
- **`default-src 'none'` and nothing else.** `frame-ancestors` does not fall back to it.
- **The header only on the start page.** Each HTML answer needs it, also error pages with buttons.
- **`postMessage(data, "*")`** with something confidential. The frame may show another page by now.
- **No check of `origin`, or a check with `includes()` or `endsWith()`.** Compare the complete origin with `===`; see
  [UrlValidation.md](UrlValidation.md).
- **`"null"` as an allowed origin.** Every sandboxed frame of any website has it. If you need to talk to your own
  sandboxed frame, compare `event.source`.
- **`allow-scripts` and `allow-same-origin` together for own pages.** The content can remove its sandbox.
- **`rel="opener"` or `window.open()` for foreign pages.** Use `window.open(sUrl, "_blank", "noopener")`; it returns
  `null`.

## Version

- `frame-ancestors`, `sandbox`, `postMessage` and `X-Frame-Options` are widely available. RFC 7034 describes the old
  header; the HTML Standard replaces its processing and leaves out `ALLOW-FROM`.
- COOP: Chrome 83, Firefox 79, Safari 15.2 (read 2026-12-25). Browsers ignore it on pages without HTTPS, except on the
  local computer.
- `target="_blank"` without `window.opener` is the rule of the HTML Standard; very old browsers need `rel="noopener"`.

## Sources

- HTML Standard, sections read:
  [`sandbox`](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox),
  [security of web messaging](https://html.spec.whatwg.org/multipage/web-messaging.html#security-postmsg),
  [`X-Frame-Options`](https://html.spec.whatwg.org/multipage/speculative-loading.html#the-x-frame-options-header),
  [opener policies](https://html.spec.whatwg.org/multipage/browsers.html#cross-origin-opener-policies),
  [`noopener`](https://html.spec.whatwg.org/multipage/links.html#link-type-noopener)
- W3C: [CSP `frame-ancestors`](https://w3c.github.io/webappsec-csp/#directive-frame-ancestors);
  RFC 7034: [X-Frame-Options](https://www.rfc-editor.org/rfc/rfc7034.html#section-2.3.2)
- MDN: [Clickjacking](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/Clickjacking),
  [`postMessage()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage),
  [COOP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Opener-Policy)
- OWASP (read 2026-12-25):
  [Clickjacking Defense](https://cheatsheetseries.owasp.org/cheatsheets/Clickjacking_Defense_Cheat_Sheet.html)

## Related files

- [ContentSecurityPolicy.md](ContentSecurityPolicy.md): the header that contains `frame-ancestors`
- [CSRF.md](CSRF.md): foreign requests with the user's cookies, `SameSite`
- [SharedMemory.md](../04-Async-and-Concurrency/SharedMemory.md): COOP together with COEP for shared memory
- [CrossContext.js](../05-Browser-Platform/CrossContext.js): a complete `postMessage` example
