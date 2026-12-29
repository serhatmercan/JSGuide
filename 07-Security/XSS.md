# Cross-Site Scripting (XSS)

Examples: [XSS.js](XSS.js)

## What it is

Data from outside ends up in a page, and the browser treats it as code. The code then runs with the full rights of
your origin: it reads the page and the storage, and it sends requests as the user. The data can come from a URL
(*reflected*) or from your database (*stored*), and it can be inserted on the server or by a script in the page
(*DOM-based*). The defence is the same in all cases: decide per place whether a value is text, a URL or markup.

## When to use it

- Every time a value that your code did not write itself is shown: form input, URL parameters, stored records, and
  answers of other services, also internal ones.
- Before you use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `srcdoc`, `eval`, or an escape
  hatch of a framework. These places are called *sinks*.

## How it works

Each context has its own rules, so there is no single function that makes a value "safe":

| Context | Defence | What it does not stop |
|---|---|---|
| Text | `textContent`, or HTML escaping in a template | nothing left to stop, unless the element is a `<script>` or `<style>` |
| Attribute | escaping **and** quotes, fixed attribute name | attributes that hold code or a URL: `onclick`, `srcdoc`, `href` |
| URL | parse it, allow `https:` and `http:` by name | a link to a harmful but valid website |
| Data for a script | separate JSON response, or JSON with `<` escaped | a script that later puts the value into a sink |
| Markup from users | a sanitizer | markup that only misleads the reader |

- **`textContent` does not escape.** It creates a text node, so there is nothing to parse. If you escape the value
  before, the user sees `&amp;`.
- **`setHTML()`** parses the string and removes everything that can run a script, whatever the configuration
  allows. Without a configuration it also removes ids, classes, `data-*` attributes and comments.
- **Trusted Types** turn the rule around. With the CSP directive `require-trusted-types-for 'script'` a sink throws
  a `TypeError` for a plain string. It accepts only objects that one of your policies has created. You review a
  few policies instead of every line that touches a sink.

## Trade-offs

- **Escape or sanitize:** escaping keeps every character and is simple. Sanitizing is needed only when users may
  format text. If you do not need formatting, do not accept markup.
- **`setHTML()` or a library:** the browser knows its own parser best and needs no updates from you. Until all your
  browsers have the API, you need a maintained library such as DOMPurify *(third-party)*, and you have to update it.
- **Escape on input or on output:** on output. Only there do you know the context, and the database keeps the
  original value.
- **Trusted Types in an old project:** start with the report-only header and collect the places. A policy named
  `default` catches all plain strings, but it hides where they come from. Use it only during the change.
- **Trusted Types protect against mistakes, not against your own code.** A policy that returns its input unchanged
  switches the protection off for everyone who can reach it.

## Common mistakes

- **Tested with `<script>`.** A script element inserted by `innerHTML` does not run, so the test looks safe. An
  event handler attribute runs.
- **A list of forbidden words.** Browsers accept many spellings of the same thing. Allow what you know instead of
  removing what you know.
- **Escaped value in an unquoted attribute.** A space ends the value, and the rest becomes a new attribute.
- **`startsWith("javascript:")` as a URL check.** The parser ignores case and leading spaces, your comparison does
  not. Compare the `protocol` of the parsed URL.
- **Sanitized, then changed.** Joining strings after the sanitizer, or reading `innerHTML` and inserting it
  elsewhere, can bring the problem back (*mutation XSS*). Sanitize as the last step, in the place of use.
- **Ids from users allowed.** An element with an id or name can hide a variable or property that your script reads
  (*DOM clobbering*). A configuration that lets ids through does not protect you.
- **Trust in the framework.** It escapes text, but not what goes through `dangerouslySetInnerHTML` or a similar
  function, and not every version checks URLs.
- **`HttpOnly` as the defence.** It hides the cookie from the script. The script can still send requests as the user.

## Version

> ⚠️ **VERSION-DEPENDENT: Trusted Types.** Baseline newly available since 2026-02-24 (Chrome 83, Firefox 148,
> Safari 26). In older browsers the code can use the same policies, but nothing enforces them.

> ⚠️ **VERSION-DEPENDENT: Sanitizer API.** Not Baseline: `setHTML()` is in Chrome 146 and Firefox 148, not in
> Safari (web-features data, read 2026-12-23). Check for the method and have a safe fallback.

- `textContent`, `DOMParser` and `URL.canParse()`: widely available.
- The Sanitizer API has moved from its own draft into the HTML Standard.

## Sources

- HTML Standard:
  [HTML parsing and insertion methods](https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#html-parsing-methods),
  [HTML sanitization](https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#html-sanitization)
  (introduction and
  [constants](https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#sanitization-constants)),
  [security considerations of the sanitizer](https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#sanitizer-security-considerations)
- W3C, Trusted Types: [introduction](https://w3c.github.io/trusted-types/dist/spec/#introduction),
  [framework](https://w3c.github.io/trusted-types/dist/spec/#framework),
  [integration with CSP](https://w3c.github.io/trusted-types/dist/spec/#integration-with-content-security-policy),
  [security](https://w3c.github.io/trusted-types/dist/spec/#security-considerations)
- MDN: [Cross-site scripting](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS),
  [Trusted Types API](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API),
  [HTML Sanitizer API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Sanitizer_API),
  [`setHTML()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/setHTML),
  [`innerHTML`](https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML)
- web.dev: [Trusted Types](https://web.dev/articles/trusted-types)
- OWASP (read 2026-12-23):
  [Cross Site Scripting Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html),
  [DOM based XSS Prevention](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html)

## Related files

- [DOM.js](../05-Browser-Platform/DOM.js): builds elements with `textContent` instead of `innerHTML`
- [WebComponents.md](../05-Browser-Platform/WebComponents.md): data in a component; shadow DOM does not protect it
- [Files.js](../05-Browser-Platform/Files.js): a file from a user can be code, for example an SVG picture
- [Storage.js](../05-Browser-Platform/Storage.js): what a script in your origin can read
