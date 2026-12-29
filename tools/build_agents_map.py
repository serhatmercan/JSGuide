"""Build ai/AGENTS.md, the entry file for AI assistants, from the folder READMEs.

JSGuide has no rules of its own: it is a collection of lookup snippets and
short chapters, and UI5 code follows the UI rules of UIGuide. ai/AGENTS.md
therefore holds a fixed text (where rules are, and the labels an assistant
must respect) and a generated map: for each area folder its topics in one
line, then one short line per file. What a file covers in detail is not in it,
because the file is loaded in every session of a project that imports it; an
assistant finds that in the folder README.

A line has the file name and marks: "B" for a browser file, "NB" for one that
runs in both, "stops" for one that stops in Node.js, "+ch" for a chapter with
the same name, and the version in brackets.

The files come from the table in the README.md of each area folder
(NN-Title-Words/), with the columns
    File | Covers | Runs in | Version | Chapter
- File: [Topic.js](Topic.js), or [Topic.md](Topic.md) for a topic that has
  only a chapter; its "Runs in" is then "—".
- Runs in: Node.js | Node.js, stops | Node.js, browser | Browser.
- Chapter: [Topic.md](Topic.md) or "—".
Folders that do not exist yet are not an error.

The topics of a folder come from "Covers" in the table "Topics Covered" of the
root README.md (Folder | Covers | Files). That table is checked, too: every area folder needs a row with a link and
the number of rows in its folder table; a folder that does not exist yet has
no link and the text *planned*.

The numbers under "At a glance" in the root README.md are checked in the same
way: example files, chapters, and the files that run to the end in Node.js,
stop there, or need a browser. The size of ai/AGENTS.md is stated there in KB
(1 KB = 1000 bytes, one decimal place). --check compares it with the generated
file; the normal build prints the size to enter, because the file has to be
written first. The rounded number of lines is not checked.

Input errors: a listed file that does not exist, a file listed twice, a
tracked topic file (.js, .cjs, .mjs, .ts, .md) that no folder README lists,
an unknown "Runs in" value, an area folder without a README, a table or
title in another form, and a root table or "At a glance" numbers that do not
match the folders.

--check fails if ai/AGENTS.md is not the file this script would write, or if
the root README.md states another size for it.

Usage (from any folder; Python 3.10 or later, git on the PATH):
    python tools/build_agents_map.py            write ai/AGENTS.md
    python tools/build_agents_map.py --check    exit 1 if ai/AGENTS.md or its stated size is not current
    python tools/build_agents_map.py --stdout   print the file instead of writing it

Exit codes: 0 success; 1 --check found a difference, or an input error,
reported on stderr; 2 invalid command-line arguments (argparse).
"""
from __future__ import annotations

import argparse
import pathlib
import re
import subprocess
import sys
from typing import NamedTuple

ROOT = pathlib.Path(__file__).resolve().parent.parent
README = ROOT / "README.md"
OUTPUT = ROOT / "ai" / "AGENTS.md"
REPOSITORY = "https://github.com/serhatmercan/JSGuide"
UIGUIDE = "https://github.com/serhatmercan/UIGuide"
COLUMNS = ["File", "Covers", "Runs in", "Version", "Chapter"]
NODE, STOPS, BOTH, BROWSER = "Node.js", "Node.js, stops", "Node.js, browser", "Browser"
RUNS_IN = (NODE, STOPS, BOTH, BROWSER)
ROOT_SECTION = "Topics Covered"
ROOT_COLUMNS = ["Folder", "Covers", "Files"]
PLANNED = "*planned*"
GLANCE_TITLE = "**At a glance**"
NONE = "—"
MARKS = {NODE: "", STOPS: "stops", BOTH: "NB", BROWSER: "B", NONE: ""}  # explained in MAP_HEADER
SIZE = re.compile(r"\[ai/AGENTS\.md\]\(ai/AGENTS\.md\)\s+\(([0-9]+\.[0-9]) KB\)")  # stated under "At a glance"
TOPIC_SUFFIXES = (".js", ".cjs", ".mjs", ".ts", ".md")

HEADER = (
    "# JSGuide — entry file for AI assistants\n"
    "\n"
    "JSGuide is a JavaScript reference for lookup: short examples, one topic per file, and chapters "
    "that explain the reasons. An example shows how a feature works; adapt it to the project, do "
    "not paste it.\n"
    "\n"
    f"Generated from the folder READMEs of JSGuide ({REPOSITORY}) by `tools/build_agents_map.py`; "
    "do not edit by hand.\n"
    "\n"
    "## 1 Rules\n"
    "\n"
    "This file has no rules, and JSGuide has no numbered rules to cite; name the file instead "
    f"(`02-Data-and-Collections/Array.js`). UI5 code follows the UI rules of UIGuide ({UIGUIDE}); "
    "import UIGuide's `ai/AGENTS.md` next to this file and cite its rules by number (UI Rule 6.4).\n"
)

MAP_HEADER = (
    "\n## 2 Where to look\n"
    "\n"
    "Each heading is a folder in the root of JSGuide. Below it stand its topics in one line, then its "
    "files. Choose the folder and the file by name. If the name does not tell enough, open the "
    "`README.md` of that folder: its table says what each file covers. In a project that imports this "
    "file, read them under `../JSGuide/` when the guide is cloned next to the project, or under "
    f"{REPOSITORY}/blob/master/.\n"
    "\n"
    "Marks:\n"
    "\n"
    "- `B`: needs a browser page, and in `12-Third-Party` also the library. Do not run it in Node.js.\n"
    "- `NB`: runs in Node.js and in the browser.\n"
    "- `stops`: stops in Node.js as expected, which is not a defect to fix. Its `// STOPS IN NODE.JS:` "
    "line names the error.\n"
    "- `+ch`: a chapter with the same name and the ending `.md` explains the reasons.\n"
    "- Brackets: the version or feature to watch.\n"
)

LABELS = (
    "\n## 3 Labels to respect\n"
    "\n"
    "- Examples without the mark `B` or `stops` run to the end with Node.js 24 and 26, unless their first "
    "line names a newer version.\n"
    "- `VERSION-DEPENDENT`: the first line of a file, or a note in a chapter, names the edition, the "
    "Node.js version and the browser support. Check them against the target before you use the feature.\n"
    "- Chapters are the `.md` files next to the examples. Read the chapter before you choose between "
    "alternatives; it explains trade-offs and links its sources.\n"
    "- `// NOTE:` explains a trap or a fix that is not obvious. Read it before you reuse the lines below it.\n"
    "- `// => <value>` is the result of the statement. Results marked `e.g.` are samples and differ "
    "between runs or machines.\n"
    "- Third-party libraries, not plain JavaScript: everything in `12-Third-Party`. "
    "Use them only if the project already does.\n"
    "- Legacy patterns are kept on purpose for comparison: `XMLHttpRequest` in `AJAX.js`, `$.ajax` in `jQuery.js`, "
    "`substr` in `String.js`, `var` in `Definition.js`, `Fundamentals.js`, `ScopeAndClosures.js` "
    "and `LegacyTests.js`. Do not modernize them; in new code use `fetch`, `slice`, `const` and `let`.\n"
    "- Demo endpoints (`jsonplaceholder.typicode.com`), service paths, keys (`\"xxx\"`) and names are "
    "placeholders. Replace them with values of the project.\n"
)

AREA = re.compile(r"^[0-9]{2}-[A-Za-z0-9-]+$")
TITLE = re.compile(r"^# [0-9]{2} — (.+)$")
LINK = re.compile(r"^\[([^\]]+)\]\(([^)/]+)\)$")
# the numbers under "At a glance"; a space in a pattern also matches a line break
GLANCE = {
    "example files": r"\*\*([0-9]+) example files\*\*",
    "chapters": r"\*\*Chapters:\*\* ([0-9]+)",
    "files that run to the end in Node.js": r"([0-9]+) files run to the end in Node\.js",
    "files that stop in Node.js": r"([0-9]+) stop there as expected",
    "files that need a browser": r"([0-9]+) need a browser",
}


class Topic(NamedTuple):
    path: str  # relative to the repository root, with "/"
    covers: str
    runs_in: str
    version: str
    chapter: str  # path or ""


class Area(NamedTuple):
    folder: str
    title: str
    topics: list[Topic]


def linked_file(cell: str, where: str) -> str:
    """Return the file name of a cell "[File](File)"."""
    link = LINK.match(cell)
    if not link or link.group(1) != link.group(2):
        raise SystemExit(f"error: {where}: not a link like [File.js](File.js): {cell}")
    return link.group(2)


def table_cells(lines: list[str]) -> list[list[str]]:
    """Return the cells of every table line."""
    return [[cell.strip() for cell in raw.strip().strip("|").split("|")] for raw in lines if raw.startswith("|")]


def read_area(folder: pathlib.Path) -> Area:
    """Read the title and the table of one folder README."""
    where = f"{folder.name}/README.md"
    readme = folder / "README.md"
    if not readme.is_file():
        raise SystemExit(f"error: {folder.name} has no README.md")
    lines = readme.read_text(encoding="utf-8").splitlines()
    title = TITLE.match(lines[0]) if lines else None
    if not title:
        raise SystemExit(f'error: {where}: the first line is not "# NN — Title"')
    table = table_cells(lines)
    if len(table) < 3 or table[0] != COLUMNS:
        raise SystemExit(f"error: {where}: no table with the columns {' | '.join(COLUMNS)}")
    topics: list[Topic] = []
    for cells in table[2:]:  # without the header row and the separator row
        if len(cells) != len(COLUMNS):
            raise SystemExit(f"error: {where}: row without {len(COLUMNS)} cells: {cells}")
        name = linked_file(cells[0], where)
        chapter = "" if cells[4] == NONE else linked_file(cells[4], where)
        chapter_only = name.endswith(".md")
        if (cells[2] != NONE) if chapter_only else (cells[2] not in RUNS_IN):
            raise SystemExit(f'error: {where}: unknown "Runs in" value for {name}: {cells[2]}')
        topics.append(Topic(f"{folder.name}/{name}", cells[1], cells[2], cells[3], chapter and f"{folder.name}/{chapter}"))
    return Area(folder.name, title.group(1), topics)


def tracked_topics() -> set[str]:
    """Return the tracked topic files: code outside ai/ and tools/, and chapters in area folders."""
    try:
        result = subprocess.run(["git", "-C", str(ROOT), "ls-files", "-z"], capture_output=True, check=True)
    except (OSError, subprocess.CalledProcessError) as error:
        raise SystemExit(f"error: cannot list the tracked files with git: {error}") from error
    found: set[str] = set()
    for path in filter(None, result.stdout.decode("utf-8").split("\0")):
        folder, _, name = path.rpartition("/")
        if not path.endswith(TOPIC_SUFFIXES) or path.startswith(("ai/", "tools/")) or name == "README.md":
            continue
        if not path.endswith(".md") or AREA.match(folder):
            found.add(path)
    return found


def read_areas() -> list[Area]:
    """Read every area folder and check the tables against the files."""
    areas = [read_area(folder) for folder in sorted(ROOT.iterdir()) if folder.is_dir() and AREA.match(folder.name)]
    if not areas:
        raise SystemExit("error: no area folder (NN-Title-Words) found")
    listed = [path for area in areas for topic in area.topics for path in (topic.path, topic.chapter) if path]
    for path in listed:
        if not (ROOT / path).is_file():
            raise SystemExit(f"error: a folder README lists a missing file: {path}")
        if listed.count(path) > 1:
            raise SystemExit(f"error: a folder README lists a file twice: {path}")
    left_out = sorted(tracked_topics() - set(listed))
    if left_out:
        raise SystemExit(f"error: no folder README lists: {', '.join(left_out)}")
    return areas


def check_root_table(areas: list[Area]) -> dict[str, str]:
    """Compare the root README with the area folders and return the topics of each folder."""
    text = README.read_text(encoding="utf-8")
    section = re.search(rf"^## {ROOT_SECTION}\n(.*?)(?=^## |\Z)", text, re.MULTILINE | re.DOTALL)
    table = table_cells(section.group(1).splitlines()) if section else []
    if len(table) < 3 or table[0] != ROOT_COLUMNS or any(len(cells) != 3 for cells in table):
        raise SystemExit(f'error: README.md: no table {" | ".join(ROOT_COLUMNS)} under "{ROOT_SECTION}"')
    expected = {f"[{area.folder}]({area.folder}/README.md)": str(len(area.topics)) for area in areas}
    found: dict[str, str] = {}
    for folder, covers, count in table[2:]:
        if count == PLANNED and AREA.match(folder) and not (ROOT / folder).exists():
            continue
        if folder not in expected or folder in found:
            raise SystemExit(f"error: README.md: wrong or repeated folder row: {folder} | {count}")
        if count != expected[folder]:
            raise SystemExit(f"error: README.md: {folder} has the count {count}, its table has {expected[folder]} files")
        found[folder] = covers
    missing = sorted(set(expected) - set(found))
    if missing:
        raise SystemExit(f"error: README.md: no row for {', '.join(missing)}")
    return {folder.partition("]")[0][1:]: covers for folder, covers in found.items()}


def check_glance(areas: list[Area]) -> None:
    """Compare the numbers under "At a glance" in the root README with the folder tables."""
    _, title, rest = README.read_text(encoding="utf-8").partition(f"{GLANCE_TITLE}\n")
    if not title:
        raise SystemExit(f'error: README.md: no line "{GLANCE_TITLE}"')
    text = rest.partition("\n## ")[0]
    topics = [topic for area in areas for topic in area.topics]
    runs_in = [topic.runs_in for topic in topics]
    expected = {
        "example files": len(topics) - runs_in.count(NONE),
        "chapters": runs_in.count(NONE) + sum(bool(topic.chapter) for topic in topics),
        "files that run to the end in Node.js": runs_in.count(NODE) + runs_in.count(BOTH),
        "files that stop in Node.js": runs_in.count(STOPS),
        "files that need a browser": runs_in.count(BROWSER),
    }
    wrong: list[str] = []
    for name, pattern in GLANCE.items():
        found = re.findall(pattern.replace(" ", r"\s+"), text)
        if len(found) != 1:
            wrong.append(f"{name}: expected one number, found {len(found)}")
        elif int(found[0]) != expected[name]:
            wrong.append(f"{name}: {found[0]}, the folder tables have {expected[name]}")
    if wrong:
        raise SystemExit(f'error: README.md, "At a glance": {"; ".join(wrong)}')


def size_text(data: bytes) -> str:
    """Return the size as the root README states it: 1 KB = 1000 bytes, one decimal place."""
    return f"{len(data) / 1000:.1f}"


def check_size(data: bytes) -> None:
    """Compare the size of ai/AGENTS.md under "At a glance" in the root README with the generated file."""
    text = README.read_text(encoding="utf-8").partition(f"{GLANCE_TITLE}\n")[2].partition("\n## ")[0]
    found = SIZE.findall(text)
    if len(found) != 1:
        raise SystemExit(f'error: README.md, "At a glance": size of ai/AGENTS.md: expected one number, found {len(found)}')
    if found[0] != size_text(data):
        raise SystemExit(
            f'error: README.md, "At a glance": size of ai/AGENTS.md: {found[0]} KB, the file has {size_text(data)} KB'
        )


def map_lines(area: Area, covers: str) -> list[str]:
    """Return the heading, the topics and one short line per file of a folder."""
    lines = [f"\n### {area.folder}\n\n{covers}\n\n"]
    for topic in area.topics:
        version = "" if topic.version == NONE else f"[{topic.version}]"
        parts = [f"`{topic.path.rpartition('/')[2]}`", MARKS[topic.runs_in], "+ch" if topic.chapter else "", version]
        lines.append(f"- {' '.join(filter(None, parts))}\n")
    return lines


def build() -> str:
    areas = read_areas()
    covers = check_root_table(areas)
    check_glance(areas)
    lines = [line for area in areas for line in map_lines(area, covers[area.folder])]
    return "".join([HEADER, MAP_HEADER, *lines, LABELS])


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="exit 1 if ai/AGENTS.md or its stated size is not current")
    group.add_argument("--stdout", action="store_true", help="print instead of writing ai/AGENTS.md")
    args = parser.parse_args()

    data = build().encode("utf-8")
    if args.stdout:
        sys.stdout.buffer.write(data)
        return 0
    if args.check:
        if OUTPUT.exists() and OUTPUT.read_bytes() == data:
            check_size(data)
            print("ai/AGENTS.md is current; the folder tables and the numbers in README.md match the files.")
            return 0
        print("ai/AGENTS.md is not current; run python tools/build_agents_map.py", file=sys.stderr)
        return 1
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_bytes(data)
    print(f"Wrote {OUTPUT.relative_to(ROOT).as_posix()} ({len(data)} bytes). Size for README.md: {size_text(data)} KB.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
