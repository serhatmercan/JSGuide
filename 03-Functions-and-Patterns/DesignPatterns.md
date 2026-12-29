# Design Patterns

Examples: [DesignPatterns.js](DesignPatterns.js)

## What it is

A design pattern is a known answer to a problem that comes back. Its name is worth more than its code: "this is an
observer" explains a design in one sentence. Many classic patterns also work around limits of a language. In 1996 Peter
Norvig compared 23 of them: in Lisp and Dylan, 16 became simpler or disappeared, at least for some uses. For strategy
and command the reason was that functions are values there. In JavaScript they are values too.

Except for this comparison and the statements about Node.js, this chapter is *team advice*.

## When to use it

First feel the problem, then take the pattern:

| Problem | Pattern | Often enough |
|---|---|---|
| the type to build is known only at run time | factory | a function that returns an object |
| one task, several ways | strategy | a function as a parameter |
| others must know that something happened | observer | one callback |
| behaviour depends on a status | state | a table of allowed steps |
| a helper must be exchangeable | dependency injection | a parameter with a default |
| an action must be undone, repeated or stored | command | keep the old states |

## How it works

**Factory.** One place knows all the classes. The callers know only the common methods. Keep the types in a `Map`: a
normal object also answers for inherited names such as `constructor`.

**Strategy.** The caller gives the way of doing it. With one operation it is a function, as in `toSorted(compare)`. A
class pays off when a strategy has settings and more than one method.

**Observer.** The sender keeps a list of listeners. In Node.js, `EventEmitter` does this, in the browser `EventTarget`.
Three questions decide about the quality: how does a listener leave, what happens after an error in a listener, and is
the call synchronous? [EventEmitter.js](../06-Node/EventEmitter.js) answers them for Node.js.

**State.** The start is one field with one value, not several flags. Two flags allow four combinations, and one of them
usually makes no sense. A table shows which steps are allowed:

```js
const oSteps = { draft: { submit: "sent" }, sent: { pay: "paid" }, paid: {} };
```

Classes per state help when each state really does something different, not only leads somewhere else.

**Dependency injection.** The object receives what it needs: a store, a clock, a random number. In production the
defaults apply, a test gives its own. No framework is needed.

**Command.** The action becomes an object with `execute()` and `undo()`. The command reads the old value when it runs,
not when it is created. A new action deletes the list for `redo`.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| pattern with classes | room to grow, clear names | more files, more jumps for the reader |
| plain function | short, easy to test | grows into a long list of parameters |
| events | the sender knows nobody | nobody sees who reacts, and in which order |
| direct call | the way is visible in the code | sender and receiver depend on each other |
| undo with commands | little memory, the actions have names | each command needs a correct way back |
| undo with old states | simple and always correct | memory, unless the states share their parts |

**The second case decides.** With one type, one way or one listener there is no pattern, only extra lines. Wait for the
second real case. Changing a function into a class later is a small step.

## Common mistakes

- **A pattern for its own sake.** `UserServiceFactoryProvider` with one implementation.
- **A singleton as a class with `getInstance()`.** A module that exports one object is simpler. Both have the same
  problem: hidden shared state that one test leaves behind for the next. Pass the object in where it matters.
- **`switch` over the type in many places.** One is fine. The same `switch` in the third file calls for a factory or a
  table.
- **`subscribe()` without a way out.** It is a memory leak, see
  [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md). Return a function that removes the listener.
- **Events for something that needs an answer.** If the sender waits for the result, call the function.
- **An error in a listener.** In your own loop and in `EventEmitter`, the listeners after it do not run. `EventTarget`
  in Node.js still calls them. The error then becomes an uncaught exception on `process.nextTick()`, which ends the
  process by default.
- **State in flags.** `Loading`, `Failed` and `Done` at the same time. Use one field.
- **Injection of everything.** Pure functions such as a tax calculation need no injection. Inject what is slow, random,
  or outside: time, network, files.
- **A container that finds dependencies by name.** The editor and the reader can no longer follow the call.
- **`undo()` for things that left the program.** A sent mail does not come back. Such an action needs a counter-action,
  for example a cancellation.
- **A command that keeps the whole document** as its old value. The list for undo then holds every version in memory.
  Limit its length.

## Version

- All examples use widely available features. Private members belong to ES2022.

## Sources

- Node.js: [Events](https://nodejs.org/docs/latest-v24.x/api/events.html) (arguments and `this`, asynchronous or synchronous, once), [`EventTarget` error handling](https://nodejs.org/docs/latest-v24.x/api/events.html#eventtarget-error-handling)
- Peter Norvig: [Design Patterns in Dynamic Languages](https://norvig.com/design-patterns/) (slides, 1996)
- MDN: [Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures), [Classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes)

## Related files

- [HigherOrderFunctions.md](HigherOrderFunctions.md): functions that take or return functions
- [ClassFeatures.md](ClassFeatures.md): composition, inheritance and mixins
- [EventEmitter.js](../06-Node/EventEmitter.js): the observer of Node.js
- [ProxyReflect.md](ProxyReflect.md): observing without the help of the object
- [FunctionDesign.md](FunctionDesign.md): parameters, results and side effects
- [ESModules.md](../10-Modules-and-Tooling/ESModules.md): one instance of a module for the whole program
- [Mocking.md](../09-Testing/Mocking.md): test doubles for injected helpers
- [LegacyTests.md](../09-Testing/LegacyTests.md): a parameter with a default value as the first cut in old code
