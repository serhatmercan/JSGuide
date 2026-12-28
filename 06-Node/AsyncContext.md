# Context across Asynchronous Work

Examples: [AsyncContext.js](AsyncContext.js)

## What it is

`AsyncLocalStorage` keeps a value for one chain of asynchronous work, for example the ID of a request. Every function in
this chain can read it, also after `await`, and requests that run at the same time do not see each other's value.

A thread in other languages can carry such a value. In Node.js all requests share one thread, so a global variable would
belong to all of them.

## When to use it

- A request ID in every log line, a trace, the database transaction of a request.
- Data that nearly every layer needs, but that is not part of the task itself.
- **Not** for normal input. A function that secretly needs a value is hard to test and hard to call from a script. Pass
  it as a parameter.

## How it works

`oStorage.run(xValue, work)` calls `work` and returns its result. Inside, and in everything that starts there,
`getStore()` returns `xValue`. Outside it returns `undefined`.

The value is remembered at the moment when the work is **registered**:

| Work | Context |
|---|---|
| after `await`, and in `then()` | that of the function with the `await`, or of the call of `then()` |
| `setTimeout`, `setImmediate`, `nextTick`, callbacks of Node.js functions | that of the call |
| `await once(oEmitter, "event")` | that of the function with the `await` |
| listener of an `EventEmitter` | that of `emit()` |
| callback that own code or a library stores and calls later | that of the later call |

The last two rows are the reason for almost every lost context. Three tools carry the context over:

- `AsyncLocalStorage.bind(fn)` returns a function that always runs in the context of now.
- `AsyncLocalStorage.snapshot()` keeps the context of now and runs any function in it later. It fits queues and classes.
- `AsyncResource` does the same for a class whose objects stand for one task, and it is visible to diagnostic tools.

## Trade-offs

- **`run()` or `enterWith()`.** `run()` ends with its function. `enterWith()` changes the context for the rest of the
  synchronous code, so the caller and the next listener of the same event see the value, too. The documentation prefers
  `run()`, and `enterWith()` is experimental.
- **One store or several.** One object per request is enough in most programs. A library should have its own storage and
  not use that of the program.
- **Object or single value.** An object can grow during the request, such as a counter. But every step can change it.
  Freeze it if it should only be read *(team advice)*.

## Common mistakes

- **Listener registered inside `run()`, and the context expected there.** It has the context of `emit()`. In the
  example, the listener of request A1 writes the ID of B2. A wrong ID in a log is worse than a missing one.
- **Own queue or pool without `snapshot()`.** All jobs run in the context of the caller that started the queue. Test it
  with two requests at the same time; with one, everything looks right.
- **Used for access control without a check.** If the context is lost, the user is `undefined` or somebody else. Stop
  with an error if there is no store, and pass the user as a parameter where it decides about rights *(team advice)*.
- **A new `AsyncLocalStorage` for each request.** Create one per purpose at the top of a module and share it with
  `export`.
- **Large data in the store.** It stays in memory as long as any timer or promise of the request is alive.
- **Expected in a worker or a second process.** The context ends at the border. Send the ID in the message, or as a
  header.
- **`getStore().ID` without `?.`** in code that also runs at the start of the program, where there is no request.

To find the place where a context is lost, log `getStore()` before and after each suspicious call. The first call with
the wrong value is the one to bind.

## Performance

| Median of 7 runs on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| 2 million `await`, no store | 161 ms | 108 ms |
| 2 million `await`, inside `run()` | 144 ms | 114 ms |
| one `getStore()` | 7 ns | 10 ns |

The difference between the first two rows is smaller than the noise. Only one storage was in use.

## Version

- `AsyncLocalStorage` is stable since Node.js 16.4, `bind()` and `snapshot()` since 22.15 and 23.11.
- The options `defaultValue` and `name` exist since Node.js 24.
- `Promise.try` in the queue example is ES2025, Baseline newly available since 2025-01-07, in Node.js 24 and 26.

> ⚠️ **VERSION-DEPENDENT: `enterWith()`, `exit()`, `disable()` and `withScope()`.** Experimental (stability 1, read
> 2026-12-24). `withScope()` works with `using` and exists since Node.js 24.20 and 25.9.

TC39 discusses the same idea for the language as "Async Context". It is at stage 2 (read 2026-12-24) and not part of
ECMAScript.

## Sources

- Node.js: [Asynchronous context tracking](https://nodejs.org/api/async_context.html) (complete)
- TC39: [Async Context](https://github.com/tc39/proposal-async-context) (stage and purpose)

## Related files

- [HttpServer.md](HttpServer.md): the entrance where a request gets its ID
- [EventEmitter.js](EventEmitter.js): order of listeners and errors
- [WorkerThreads.md](WorkerThreads.md): a pool that could keep the context of each task
- [ConcurrencyLimits.md](../04-Async-and-Concurrency/ConcurrencyLimits.md): queues
- [ResourceManagement.md](../01-Language-Core/ResourceManagement.md): how `using` ends a scope
- [Diagnostics.md](Diagnostics.md): channels and traces
