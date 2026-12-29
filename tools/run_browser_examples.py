"""Run the browser examples in Chrome and Edge and compare their "// => " comments with the real results.

Which files run: every file with "Browser" in the "Runs in" column of the
folder READMEs that tools/browser_pages.mjs lists under PAGES. The files under
NOT_COVERED are named with the reason. A browser file in neither list, or an
entry without such a file, is an error.

Each file runs in a new headless browser with a new profile in a temporary
folder, which is removed at the end. The page comes from a server on
127.0.0.1; the browser reaches no other host. There are no clicks and no keys,
and Firefox is not covered: test both by hand.

The forms of a result comment are the same as in run_examples.py, with these
differences:
- What a callback prints later belongs to no statement here: it is compared
  with the comments that have no result yet.
- "Chrome and Edge 159: <value>; Firefox 162: <value>": the first value counts.
A comment without its result after SECONDS seconds, and an error that nobody
catches, are differences.

tools/run_browser_examples.mjs starts the browser and does the comparison.

Usage (from any folder; Python 3.10 or later, Node.js 24 or later, git):
    python tools/run_browser_examples.py                 all covered files
    python tools/run_browser_examples.py 05-Browser-Platform/DOM.js ...

JSGUIDE_BROWSERS lists the browser binaries, separated like PATH (";" on
Windows, ":" elsewhere). Without it, Chrome and Edge are looked for in their
usual places. Node.js is found as in run_examples.py (JSGUIDE_NODE, first
entry).

Exit codes: 0 everything matches; 1 a difference, an input error, no browser
found, or stopped with Ctrl+C; 2 invalid command-line arguments (argparse).
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from concurrent.futures import Future, ThreadPoolExecutor

sys.dont_write_bytecode = True  # keep tools/ free of __pycache__
from build_agents_map import BROWSER, ROOT, read_areas  # noqa: E402
from run_examples import node_binaries  # noqa: E402

SCRIPT = pathlib.Path(__file__).resolve().parent / "run_browser_examples.mjs"
SECONDS = 20  # for one file in one browser
WORKERS = 4
PLACES = {
    "win32": {"Chrome": ["Google/Chrome/Application/chrome.exe"], "Edge": ["Microsoft/Edge/Application/msedge.exe"]},
    "darwin": {
        "Chrome": ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"],
        "Edge": ["/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"],
    },
    "linux": {"Chrome": ["google-chrome", "google-chrome-stable"], "Edge": ["microsoft-edge", "microsoft-edge-stable"]},
}
running: set[subprocess.Popen] = set()


def browser_binaries() -> list[str]:
    """Return the path of every browser to use, and name the ones that are missing."""
    listed = [entry for entry in os.environ.get("JSGUIDE_BROWSERS", "").split(os.pathsep) if entry]
    if listed:
        found = [(entry, shutil.which(entry)) for entry in listed]
        missing = [entry for entry, path in found if not path]
        if missing:
            raise SystemExit(f"error: browser not found: {', '.join(missing)}")
        return [path for _, path in found]
    folders = [os.environ[name] for name in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA") if name in os.environ]
    binaries = []
    for name, places in PLACES.get(sys.platform, PLACES["linux"]).items():
        if sys.platform == "win32":
            places = [os.path.join(folder, place) for folder in folders for place in places]
        path = next(filter(None, map(shutil.which, places)), None)
        if path:
            binaries.append(path)
        else:
            print(f"{name}: not found, so nothing was tested in it")
    if not binaries:
        raise SystemExit("error: no browser found; name one in JSGUIDE_BROWSERS")
    return binaries


def choose_files(node: str, wanted: list[str]) -> tuple[list[str], dict[str, str]]:
    """Return the files to run and the files that are not covered, with the reason."""
    process = subprocess.run([node, str(SCRIPT)], capture_output=True, encoding="utf-8")
    if process.returncode:
        raise SystemExit(f"error: {SCRIPT.name} did not start:\n{process.stderr.strip()}")
    lists = json.loads(process.stdout)
    covered, not_covered = lists["covered"], lists["notCovered"]
    files = [topic.path for area in read_areas() for topic in area.topics if topic.runs_in == BROWSER]
    problems = [f"{file} is in no list" for file in files if file not in covered and file not in not_covered]
    problems += [f"{file} is in both lists" for file in covered if file in not_covered]
    problems += [f"{file} is not a browser file in a folder README" for file in {*covered, *not_covered} - {*files}]
    if problems:
        raise SystemExit("error: tools/browser_pages.mjs: " + "; ".join(sorted(problems)))
    if not wanted:
        return [file for file in files if file in covered], not_covered
    names = [file.replace("\\", "/") for file in wanted]
    reasons = {name: not_covered.get(name, "not a browser file in a folder README") for name in names if name not in covered}
    unknown = [f"{name} ({reason})" for name, reason in reasons.items()]
    if unknown:
        raise SystemExit(f"error: not covered: {', '.join(unknown)}")
    return [file for file in files if file in names], {}


def remove(folder: pathlib.Path) -> bool:
    """Remove a folder; the browser may hold its files for a moment after its end."""
    for _ in range(100):
        shutil.rmtree(folder, ignore_errors=True)
        if not folder.exists():
            return True
        time.sleep(0.1)
    return False


def run(node: str, browser: str, file: str, folder: pathlib.Path) -> dict:
    """Run one file in one browser; return the answer of run_browser_examples.mjs."""
    profile = pathlib.Path(tempfile.mkdtemp(dir=folder))
    command = [node, "--no-warnings", str(SCRIPT), browser, file, str(profile), str(SECONDS)]
    env = {**os.environ, "TZ": "UTC"}
    env.pop("NODE_OPTIONS", None)
    # stdin stays open: when it closes, because this process has ended, the script and its browser end, too
    process = subprocess.Popen(command, cwd=ROOT, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    running.add(process)
    emergency = threading.Timer(SECONDS + 20, process.kill)  # the script has its own limit, which comes first
    emergency.start()
    try:
        text = process.stdout.read().decode("utf-8")
        message = process.stderr.read().decode("utf-8", "replace").strip()
        process.wait()
    finally:
        emergency.cancel()
        running.discard(process)
        process.stdin.close()
        remove(profile)
    if not text:
        return {"differences": [], "problems": [f"no result, exit code {process.returncode}", *message.splitlines()[-5:]]}
    return json.loads(text)


def wait_for(future: Future) -> dict:
    """Return the result; unlike future.result(), this can be stopped with Ctrl+C on Windows, too."""
    while not future.done():
        time.sleep(0.05)
    return future.result()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("files", nargs="*", help="files to run, relative to the repository root (default: all covered files)")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")

    node = node_binaries()[0][0]
    files, not_covered = choose_files(node, args.files)
    browsers = browser_binaries()
    failed = 0
    folder = pathlib.Path(tempfile.mkdtemp(prefix="jsguide-"))
    pool = ThreadPoolExecutor(WORKERS)
    try:
        futures = {(browser, file): pool.submit(run, node, browser, file, folder) for browser in browsers for file in files}
        for browser in browsers:
            product = wait_for(futures[browser, files[0]]).get("product", "version unknown")
            print(f"{pathlib.Path(browser).stem} ({product})")
            for file in files:
                result = wait_for(futures[browser, file])
                details = [f"line {line}: {text}" for line, text in result["differences"]] + result["problems"]
                failed += bool(details)
                summary = "failed" if details else f"{result['compared']} compared, {result['samples']} samples"
                print(f"  {'FAIL' if details else 'ok  '} {file}: {summary}", flush=True)
                for detail in details:
                    print(f"         {detail}")
    except KeyboardInterrupt:
        raise SystemExit("stopped") from None
    finally:
        pool.shutdown(wait=False, cancel_futures=True)
        for process in list(running):
            process.kill()  # its browser ends with it
        pool.shutdown()
        if not remove(folder):
            print(f"error: could not remove {folder}", file=sys.stderr)
            failed += 1
    for file, reason in not_covered.items():
        print(f"not covered: {file}: {reason}")
    print("Every result matches." if not failed else f"{failed} failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
