#!/usr/bin/env python3
"""Structural sanity check for .tsx files: JSX tag balance plus bracket balance.

Not a full parser, but it catches the class of error that breaks a build: an unbalanced tag or bracket.
A '<' starts a tag only when it is followed by '/', '>', or a name that is either a known HTML element
or starts with an uppercase letter (a component). That keeps `Record<string, string>` and `a < b` out.
"""
import re
import sys
from pathlib import Path

HTML = set("""a abbr address area article aside audio b bdi bdo blockquote br button canvas caption cite code col
colgroup data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3
h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label legend li link main map mark menu meta meter nav
noscript object ol optgroup option output p param picture pre progress q rp rt ruby s samp script section select slot
small source span strong style sub summary sup table tbody td template textarea tfoot th thead time title tr track u
ul var video wbr svg path g circle rect line polyline polygon text tspan defs use symbol""".split())

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


def strip_literals(src: str) -> str:
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c == "/" and i + 1 < n and src[i + 1] == "/" and not (i > 0 and src[i - 1] == "\\"):
            j = src.find("\n", i)
            i = n if j < 0 else j
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c == "/" and i + 1 < n and src[i + 1] not in ">/ {}=,);&|\t\n" and _regex_start(out):
            i += 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == "/" or src[i] == "\n":
                    i += 1
                    break
                i += 1
            out.append('""')
            continue
        if c in "\"'`":
            q, i = c, i + 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                i += 1
            out.append('""')
            continue
        out.append(c)
        i += 1
    return "".join(out)


def _regex_start(out: list[str]) -> bool:
    """A '/' starts a regex literal when it follows an operator, '(', ',', ':', '=', '[', '{', ';' or the start."""
    tail = "".join(out).rstrip()
    if not tail:
        return True
    return tail[-1] in "=(,:!&|?{};["


def _skip_element(src: str, j: int, line: int) -> int:
    """Index just past the JSX element starting at src[j] (self-closing, or through its closing tag)."""
    m = re.match(r"</?([A-Za-z][A-Za-z0-9._:-]*)?", src[j:])
    name = (m.group(1) or "") if m else ""
    k = j + (len(m.group(0)) if m else 1)
    depth = 0
    while k < len(src):
        ch = src[k]
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
        elif depth == 0 and src.startswith("/>", k):
            return k + 2
        elif depth == 0 and ch == ">" and name:
            break
        elif depth == 0 and ch == ">":
            break
        k += 1
    if not name:
        end = src.find("</>", k)
        return (end + 3) if end >= 0 else k + 1
    end = src.find("</" + name + ">", k)
    return (end + len(name) + 3) if end >= 0 else k + 1


def check(path: Path) -> str | None:
    src = strip_literals(path.read_text(encoding="utf-8"))
    stack, line, i, n = [], 1, 0, len(src)
    while i < n:
        c = src[i]
        if c == "\n":
            line += 1
            i += 1
            continue
        if c != "<":
            i += 1
            continue
        closing = src.startswith("</", i)
        k = i + (2 if closing else 1)
        if src.startswith(">", k):  # fragment
            if closing:
                if not stack or stack[-1][0] != "":
                    top = stack[-1][0] if stack else "nothing"
                    return f"{path}:{line}: closing fragment with <{top}> open"
                stack.pop()
            else:
                stack.append(("", line))
            i = k + 1
            continue
        m = re.match(r"[A-Za-z][A-Za-z0-9._:-]*", src[k:])
        if not m:
            i += 1
            continue
        name = m.group(0)
        if not (name[0].isupper() or name in HTML):
            i += 1
            continue
        # A type argument or generic call, not a tag: `Map<SortKey, ...>`, `querySelector<HTMLDivElement>(...)`,
        # `foo<K>(...)`. The '<' there follows an identifier, or the name is followed by '>' and then '('.
        if not closing:
            j0 = i - 1
            if name[0].isupper() and j0 >= 0 and (src[j0].isalnum() or src[j0] in "_$"):
                i += 1
                continue
            if re.match(r"^\s+(extends|,|=)\b", src[k + len(name):]) or re.match(r"^,\s*$", src[k + len(name):k + len(name) + 3]):
                i += 1
                continue
            if name[0].isupper() and re.match(r"^>[ \t\n]*\(", src[k + len(name):]):
                i += 1
                continue
        depth, j = 0, i + 1
        while j < n:
            ch = src[j]
            if ch == "\n":
                line += 1
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
            elif ch == "<" and depth == 0 and src[:j].rstrip().endswith("="):
                # JSX as a bare attribute value: `desc=<>{...}</>`. Skip the whole element so its
                # tags do not end this one early.
                j = _skip_element(src, j, line)
                continue
            elif ch == ">" and depth == 0:
                break
            j += 1
        if j >= n:
            return f"{path}:{line}: unterminated tag <{name}"
        self_closing = src[i:j].rstrip().endswith("/")
        if closing:
            if not stack:
                return f"{path}:{line}: closing </{name}> with nothing open"
            top, tline = stack.pop()
            if top != name:
                return f"{path}:{line}: closing </{name}> but <{top}> opened at line {tline}"
        elif not self_closing and name not in VOID:
            stack.append((name, line))
        i = j + 1
    if stack:
        top, tline = stack[-1]
        return f"{path}:{tline}: <{top}> never closed ({len(stack)} open at end)"
    for o, c in (("(", ")"), ("{", "}"), ("[", "]")):
        if src.count(o) != src.count(c):
            return f"{path}: unbalanced {o}{c}: {src.count(o)} vs {src.count(c)}"
    # A name declared twice inside the same block is a duplicate binding: TypeScript refuses it, and a check that
    # only counts brackets never sees it. A declaration's block is the nearest earlier line, less indented, that
    # opens one.
    lines = path.read_text(encoding="utf-8").split("\n")
    owners = []
    for n, raw in enumerate(lines, 1):
        indent = len(raw) - len(raw.lstrip())
        owner = None
        for prev in range(n - 2, -1, -1):
            prev_raw = lines[prev]
            if not prev_raw.strip():
                continue
            prev_indent = len(prev_raw) - len(prev_raw.lstrip())
            if prev_indent < indent and prev_raw.rstrip().endswith(("{", "=>", "(", ",")):
                owner = prev + 1
                break
        owners.append(owner)
    decls = {}
    for n, raw in enumerate(lines, 1):
        m = re.match(r"^(\s*)(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*[:=]", raw)
        if not m:
            continue
        key = (owners[n - 1], m.group(2))
        if key in decls:
            return f"{path}:{n}: '{m.group(2)}' is declared twice in the same block (first at line {decls[key]})"
        decls[key] = n
    return None


def main(argv):
    targets = [Path(a) for a in argv[1:]] or list(Path("src").rglob("*.tsx"))
    bad = 0
    for t in targets:
        if not t.is_file():
            continue
        msg = check(t)
        if msg:
            bad += 1
            print(msg)
    print(f"checked {len(targets)} file(s), {bad} problem(s)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
