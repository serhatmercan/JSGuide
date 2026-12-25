"""Run the Node.js examples and compare their "// => " comments with the real results.

Which files run comes from the "Runs in" column of the folder READMEs:
- Node.js and "Node.js, browser": the file must run to the end;
- "Node.js, stops": the file must stop with the error that its line
  "// STOPS IN NODE.JS: <Name>: <message>" names;
- Browser: not run.
A file whose first line is "// VERSION-DEPENDENT: ... Node.js NN+ ..." is
skipped, and reported as skipped, in an older Node.js version. The label may
name a minor or patch version too: "Node.js 24.5+", "Node.js 24.11.1+".

Forms of a result comment (the text after "// => "):
- <value>                    the value of the statement or of the declared
                             variable, or what the statement prints, also later
                             in a callback; a promise is compared once settled
- <value> (<explanation>)    a last part in parentheses is not compared
- name = <value>, name2 = .. variables after the statement
- <value> <value> ...        a statement that runs or prints several times: all
                             results in order, separated by a space or ", "
- // => <label> on its own line, then a /* */ block: the block is the result of
                             the statement above
- a text that contains e.g.  a sample (date, random number, locale): the line
                             runs, but is not compared
A comment that no run reaches is a difference, not a pass.

tools/run_examples_hook.mjs does the comparison inside Node.js; it changes the
example only in memory. The time zone is UTC in every run.

Usage (from any folder; Python 3.10 or later, git on the PATH):
    python tools/run_examples.py                 all files
    python tools/run_examples.py 02-Data-and-Collections/Array.js ...

JSGUIDE_NODE lists the Node.js binaries, separated like PATH (";" on Windows,
":" elsewhere); without it, "node" from the PATH is used.

Exit codes: 0 everything matches; 1 a difference or an input error; 2 invalid
command-line arguments (argparse).
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.dont_write_bytecode = True  # keep tools/ free of __pycache__
from build_agents_map import BROWSER, NONE, ROOT, STOPS, Topic, read_areas  # noqa: E402

HOOK = pathlib.Path(__file__).resolve().parent / "run_examples_hook.mjs"
SECONDS = 30
WORKERS = 4
STOP_LINE = re.compile(r"^// STOPS IN NODE\.JS: (.+)$", re.MULTILINE)
VERSION_LINE = re.compile(r"^// VERSION-DEPENDENT:.*?Node\.js ([0-9]+(?:\.[0-9]+){0,2})\+")


def node_binaries() -> list[tuple[str, str]]:
    """Return (path, version) of every Node.js binary to use."""
    binaries: list[tuple[str, str]] = []
    for entry in filter(None, os.environ.get("JSGUIDE_NODE", "node").split(os.pathsep)):
        path = shutil.which(entry)
        if not path:
            raise SystemExit(f"error: Node.js binary not found: {entry}")
        version = subprocess.run([path, "--version"], capture_output=True, text=True, check=True).stdout.strip()
        binaries.append((path, version))
    if not binaries:
        raise SystemExit("error: JSGUIDE_NODE names no Node.js binary")
    return binaries


def is_older(version: str, needed: str) -> bool:
    """Compare a version such as "v24.4.1" with the version of a label, such as "24.5"."""
    current, wanted = ([int(part) for part in re.findall("[0-9]+", text)[:3]] for text in (version, needed))
    return current < wanted


def run(node: str, version: str, topic: Topic) -> tuple[bool, str, list[str]]:
    """Run one file; return (passed, summary, details)."""
    file = ROOT / topic.path
    source = file.read_text(encoding="utf-8")
    needed = VERSION_LINE.match(source)
    if needed and is_older(version, needed.group(1)):
        return True, f"skipped, needs Node.js {needed.group(1)}+", []
    stop = STOP_LINE.search(source)
    if (topic.runs_in == STOPS) != bool(stop):
        return False, "failed", ['"Node.js, stops" and a "// STOPS IN NODE.JS:" line must appear together']

    with tempfile.TemporaryDirectory(prefix="jsguide-") as folder:
        result_file = pathlib.Path(folder) / "result.json"
        env = {**os.environ, "TZ": "UTC", "JSGUIDE_FILE": str(file), "JSGUIDE_RESULT": str(result_file)}
        env.pop("NODE_OPTIONS", None)
        command = [node, "--no-warnings", "--import", HOOK.as_uri(), str(file)]
        try:
            process = subprocess.run(command, cwd=ROOT, env=env, capture_output=True, stdin=subprocess.DEVNULL, timeout=SECONDS)
        except subprocess.TimeoutExpired:
            return False, "failed", [f"still running after {SECONDS} seconds"]
        if not result_file.exists():
            error = process.stderr.decode("utf-8", "replace").strip().splitlines()
            return False, "failed", [f"no result, exit code {process.returncode}", *error[-3:]]
        result = json.loads(result_file.read_text(encoding="utf-8"))

    details = [f"line {line}: {text}" for line, text in result["differences"]]
    if stop:
        if process.returncode == 0:
            details.append(f"ran to the end, expected {stop.group(1)}")
        elif result["uncaught"] != stop.group(1).strip():
            details.append(f"stopped with {result['uncaught']}, expected {stop.group(1)}")
    elif process.returncode != 0:
        details.append(f"stopped with exit code {process.returncode}: {result['uncaught']}")
    summary = f"{result['compared']} compared, {result['samples']} samples" + (", stops as expected" if stop else "")
    return not details, summary if not details else "failed", details


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("files", nargs="*", help="files to run, relative to the repository root (default: all)")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")

    topics = [topic for area in read_areas() for topic in area.topics if topic.runs_in not in (BROWSER, NONE)]
    if args.files:
        wanted = {file.replace("\\", "/") for file in args.files}
        unknown = sorted(wanted - {topic.path for topic in topics})
        if unknown:
            raise SystemExit(f"error: not a Node.js example in a folder README: {', '.join(unknown)}")
        topics = [topic for topic in topics if topic.path in wanted]

    failed = 0
    for node, version in node_binaries():
        print(f"Node.js {version}")
        with ThreadPoolExecutor(WORKERS) as pool:
            for topic, (passed, summary, details) in zip(topics, pool.map(lambda t: run(node, version, t), topics)):
                failed += not passed
                print(f"  {'ok  ' if passed else 'FAIL'} {topic.path}: {summary}")
                for detail in details:
                    print(f"         {detail}")
    print("Every result matches." if not failed else f"{failed} failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
