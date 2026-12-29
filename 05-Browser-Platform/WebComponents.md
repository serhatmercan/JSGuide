# Web Components

Examples: [WebComponents.js](WebComponents.js)

## What it is

You give the browser a new element, for example `<shop-card>`, with a class that says how it behaves. Three parts belong
to it, and each works alone: **custom elements** (the name and the class), **shadow DOM** (an own tree with own styles
inside the element) and **slots** (places where the content of the page appears).

## When to use it

- **One component for several frameworks**, or for pages without one: a design system, a widget for other teams.
- **A small island in a page from the server** that needs some behaviour, without a framework for the whole page.
- **When it is not worth it:** the component lives in one application that already has a framework. You would write
  yourself what the framework gives you: templates, updates when data changes, server rendering.
- **When you only want to divide the page:** a function that returns an element is enough. For own styles without a
  class a naming rule in the CSS is enough.
- **Not for a finished control.** A `<button>` or a checkbox brings keyboard, focus, role and form data.

## How it works

| Method | When | What belongs in it |
|---|---|---|
| `constructor` | the element is created | start values, own listeners, shadow root; no attributes, no children |
| `attributeChangedCallback` | an attribute from `observedAttributes` changes, also at the start | update the display |
| `connectedCallback` | the element comes into the page, also after each move | build, load, listen to `window` |
| `disconnectedCallback` | it leaves the page, also before each move | stop everything |

**Attributes and properties.** An attribute is text, and it is what HTML can set. A property takes any value. For simple
values connect both: the getter reads the attribute, the setter writes it. A list is a property only.

**The definition can come later than the element.** Until then it is an empty `HTMLElement`, which CSS finds with
`:not(:defined)`. Then the browser makes it a real one and calls the callbacks. A property that somebody has set in the
meantime hides your setter, so take it out and set it again.

**Shadow DOM** keeps selectors apart in both directions. What comes in from outside:

| Way | Good for |
|---|---|
| inherited values (font, `color`) | the component fits into the page without work |
| custom properties: `color: var(--card-color, black)` | single values that you offer |
| `::part(title)` | one element inside that the page may style freely |
| slots | content of the page; it stays in the page and has its styles |

**Events** that cross the border get the component as `target`. Send your own events from the component itself, then
they need no `composed`. See [EventModel.md](EventModel.md).

**Form fields.** With `static formAssociated = true` and `attachInternals()` the element is a field: `setFormValue()`
for the data, `setValidity()` for the check, `formResetCallback()` and `formDisabledCallback()` for the form around it.
When the user comes back to a page that was not kept, the browser fills normal fields again. An own field gets its
value only through `formStateRestoreCallback(state)`. The state is the second argument of `setFormValue(value, state)`;
without it, the browser hands over the value.

**Accessibility.** An own element means nothing to a screen reader. Set `internals.role` and values such as
`internals.ariaChecked`: these are defaults, and the page can still overwrite them with attributes. Add `tabindex` and
the keys that users expect for this role. If a real field is inside, `delegatesFocus: true` hands the focus on to it.

```js
class ShopSwitch extends HTMLElement {
    static formAssociated = true;
    #oInternals = this.attachInternals();

    constructor() {
        super();
        this.#oInternals.role = "switch";
    }
}
```

## Trade-offs

- **With or without shadow DOM.** With it, no style of the page can break the component, but global styles do not help
  it either, and labels or descriptions cannot point from outside to an element inside. Without it, the component is
  plain HTML that the page can style *(team advice: take shadow DOM for components that go to others)*.
- **`open` or `closed`.** `closed` makes tests and debugging harder and protects nothing: every script of the page has
  the same rights. Take `open`. For foreign code use a frame, see [Framing.md](../07-Security/Framing.md).
- **Own form field or a real field inside.** An own field gives you full control, and you rebuild everything. A real
  `<input>` in the light DOM of the component needs nothing of this.
- **Declarative shadow DOM.** The server sends the finished tree in `<template shadowrootmode="open">`, so the user sees
  it before the script runs. The price: the server must know the inside of your component.

## Common mistakes

- **Listeners that pile up.** Moving an element calls `connectedCallback` again. Use one `AbortController` per
  connection and abort it in `disconnectedCallback`.
- **Children expected in `connectedCallback`.** While the page is loading it runs at the start tag, and there are none.
  Listen to `slotchange`.
- **Attributes or children set in the constructor.** `createElement()` reports an error and returns an
  `HTMLUnknownElement`.
- **`innerHTML` with data in the shadow root.** Shadow DOM does not protect against cross-site scripting. Use
  `textContent`, see [XSS.md](../07-Security/XSS.md).
- **`:host` without `[hidden]`.** `:host { display: block; }` beats the `hidden` attribute. Add
  `:host([hidden]) { display: none; }`.
- **A label around an own form field.** In Firefox 162 a click on the field arrives twice, so a switch goes on and off
  again; in Chrome and Edge 159 it arrives once (own test). Put the label next to the field and connect it with `for`.
- **An own form field without `formStateRestoreCallback()`.** After a return the text fields are filled and your field
  is empty. Chrome 159, Edge 159 and Firefox 162 call it on the way back. After a reload only Firefox does; Chrome and
  Edge then leave normal fields empty, too (own test).
- **A name without a prefix.** Names are valid for the complete page and cannot be taken back. The second `define()`
  with the same name throws.

## Version

- Custom elements, shadow DOM and slots are widely available since 2022-07-15, `::part()` since 2023-01-28, form fields
  with `ElementInternals` since 2025-09-27, declarative shadow DOM since 2026-08-20, own states with `:state()` since
  2026-11-17.
- `<p is="shop-text">` (own versions of built-in elements) does not work in Safari. Do not use it.
- `connectedMoveCallback()` replaces the two callbacks when an element is moved with `moveBefore()`: Chrome 133 and
  Firefox 144, not in Safari (read 2026-12-29).

> ⚠️ **VERSION-DEPENDENT: scoped registries.** `new CustomElementRegistry()` holds names for one shadow root only, so
> two versions of a component can live in one page. Baseline newly available since 2026-10-27.

## Sources

- HTML Standard: [custom elements](https://html.spec.whatwg.org/multipage/custom-elements.html) (names, requirements for
  constructors, `ElementInternals`), [`label`](https://html.spec.whatwg.org/multipage/forms.html#the-label-element)
- MDN: [Using custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements),
  [Using shadow DOM](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM),
  [Using templates and slots](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_templates_and_slots),
  [`ElementInternals`](https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals),
  [`attachShadow()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow),
  [`::part()`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/::part),
  [`:defined`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:defined)

## Related files

- [EventModel.md](EventModel.md): `target`, `composed` and the way of an event
- [XSS.md](../07-Security/XSS.md): data in the page without markup
- [DOMUpdates.js](DOMUpdates.js): templates, copies and what a move loses
- [ClassFeatures.md](../03-Functions-and-Patterns/ClassFeatures.md): private members and static fields
- [Observers.js](Observers.js): observers that also need an end
- [Framing.md](../07-Security/Framing.md): a real border for foreign code
