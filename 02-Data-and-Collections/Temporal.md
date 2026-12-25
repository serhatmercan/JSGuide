# Temporal

Examples: [Temporal.js](Temporal.js)

## What it is

`Temporal` is the successor of `Date`. `Date` is one type for everything: inside it is a count of milliseconds, outside
it shows the fields of UTC or of the computer's zone. `Temporal` has one type per question, and no value ever changes.

| Type | Answers | Example |
|---|---|---|
| `PlainDate` | which day in the calendar | `2026-03-28` |
| `PlainTime` | which time on the clock | `08:30:00` |
| `PlainDateTime` | both, but not where | `2026-03-28T08:30:00` |
| `ZonedDateTime` | both, and in which zone | `2026-03-28T08:30:00+01:00[Europe/Berlin]` |
| `Instant` | which moment, the same everywhere | `2026-03-28T07:30:00Z` |
| `Duration` | how long | `PT8H45M` |

## When to use it

| Data | Type | Reason |
|---|---|---|
| birthday, due date, public holiday | `PlainDate` | the day is the same in every zone |
| opening hours, alarm | `PlainTime` | belongs to no single day |
| log entry, payment, anything that has happened | `Instant` | one fixed moment |
| meeting in the future | `ZonedDateTime` | the people follow the clock of a place |
| local time from a form, zone still unknown | `PlainDateTime` | add the zone later with `toZonedDateTime()` |

This table is *team advice*. It follows from what each type stores.

## How it works

**A day and 24 hours.** `add({ days: 1 })` keeps the time on the clock, `add({ hours: 24 })` counts real time. The two
differ when the clock changes. In Berlin the night to 2026-03-29 has one hour less:

| Start 2026-03-28 12:00 | Result |
|---|---|
| plus 1 day | 2026-03-29 12:00, 23 hours later |
| plus 24 hours | 2026-03-29 13:00 |

`PlainDateTime` has no zone and knows nothing about this. There every day has 24 hours.

**Local times that are missing or come twice.** From a moment to the local time there is always one answer. The way back
can have none or two. `disambiguation` decides:

| Value | 02:30 is skipped (March) | 02:30 comes twice (October) |
|---|---|---|
| `compatible` (default) | 03:30 | the first |
| `earlier` | 01:30 | the first |
| `later` | 03:30 | the second |
| `reject` | `RangeError` | `RangeError` |

`Date` does the same as `compatible`, but without a choice and without a hint.

**Text with a zone.** RFC 9557 extends the known format by the zone in brackets. The offset and the zone can contradict
each other, for example after a country has changed its rules. `ZonedDateTime.from()` then throws a `RangeError`. With
`offset: "ignore"` the time on the clock stays, with `offset: "use"` the moment stays.

**Comparing.** `<`, `>` and `-` throw a `TypeError`, because `valueOf()` refuses. `===` compares two objects and is
almost never true. Use `compare()` for sorting and `equals()` for the same value. For two `ZonedDateTime` values,
`compare()` looks at the moment only, `equals()` also at the zone.

**Durations.** 90 minutes stay 90 minutes until `round({ largestUnit: "hour" })`. Months and years have no fixed length:
`total("day")` of one month is an error without `relativeTo`.

**From and to `Date`.** `toTemporalInstant()` gives the moment. For a day you must name a zone first. The way back goes
through `epochMilliseconds`; everything below a millisecond is lost.

| Trap of `Date` | `Temporal` |
|---|---|
| January is month 0 | January is month 1 |
| `setMonth()` changes the object, also for others who hold it | `with()` and `add()` give a new object |
| 31 February becomes 3 March | text: `RangeError`; fields: 28 February, or `RangeError` with `overflow: "reject"` |
| `"2026-03-28"` is midnight in UTC, with a time it is local time | a `PlainDate` has no zone |
| only UTC and the zone of the computer | every named zone |

## Trade-offs

- **More types to choose from.** A wrong choice shows early, because a missing zone or offset is an error.
- **A named zone needs current data.** The rules come with the engine. A server and a browser of different age can
  calculate different moments for a date in the future.
- **An offset is not a zone.** `+01:00` as a zone is accepted, but it knows no clock change.
- **Two worlds for some time.** Many libraries expect `Date`. Convert at the border and use `Temporal` inside. *Team
  advice.*

## Common mistakes

- **An `Instant` for a meeting in the future.** If the rules of the zone change, the meeting moves on the clock.
- **A `PlainDate` made from a moment without thinking about the zone.** 23:30 in UTC is already the next day in Berlin.
- **Adding one month again and again.** 31 January plus 1 month plus 1 month is 28 March. Count from the first date.
- **`hour` instead of `hours` in a duration.** Beside a correct unit it is ignored without an error.
- **`new Date(oZoned)`.** It throws a `TypeError`. Use `epochMilliseconds`.
- **`Intl.DateTimeFormat` with a `ZonedDateTime`.** `format()` throws a `TypeError`, because both know a zone. Use
  `toLocaleString()` of the value.
- **Temporal objects as keys of a `Map` or in a `Set`.** They are compared by reference. Use `toString()`.

## Version

> ⚠️ **VERSION-DEPENDENT: `Temporal`.** ES2027, Baseline newly available (2026-12-14). Node.js has it without a flag
> since 26.0.0 (tested). Node.js 24 does not have it: `typeof Temporal` is `"undefined"` there.

## Sources

- Temporal proposal: [specification](https://tc39.es/proposal-temporal/), [local times that are missing or come twice](https://tc39.es/proposal-temporal/#sec-temporal-disambiguatepossibleepochnanoseconds), [adding to a zoned time](https://tc39.es/proposal-temporal/#sec-temporal-addzoneddatetime)
- IETF: [RFC 9557, Date and Time on the Internet: Timestamps with Additional Information](https://www.rfc-editor.org/rfc/rfc9557)
- MDN: [`Temporal`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal), [`ZonedDateTime`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime), [`Duration`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/Duration), [`Date`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date)
- Node.js: [release notes of version 26](https://github.com/nodejs/node/blob/main/doc/changelogs/CHANGELOG_V26.md)

## Related files

- [Date.js](Date.js): the older type, for code that must run in Node.js 24
- [Intl.js](Intl.js): dates, relative times and durations as text
- [Sorting.js](Sorting.js): comparators
