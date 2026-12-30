"""Over the real server, with agents of the stand-in harness in a private tmux."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

pytest.importorskip("playwright.sync_api")

from orberad.testing import browser, plugins, web
from playwright.sync_api import expect

from e2e.conftest import CHOOSE, ROOT


def orberad(*args: str) -> str:
    """The command line, run as a person."""
    done = subprocess.run(
        [sys.executable, "-P", "-c", web.PERSON, *args],
        env=dict(os.environ),
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert done.returncode == 0, (args, done.stdout, done.stderr)
    return done.stdout


def start(folder: Path) -> dict[str, Any]:
    out = json.loads(orberad("new", "--kind", "fake", "--dir", str(folder), "--json"))
    return out.get("agent") or out.get("card") or out


def test_real_agents_are_drawn_in_the_look(
    isolated: Path, real_tmux_bin: str, tmp_path: Path
) -> None:
    plugins.home_with(ROOT, isolated)
    quiet, asking = start(tmp_path), start(tmp_path)
    orberad("send", asking["ref"], "/ask Go on?|yes|no")
    with web.ServerProcess() as server, browser.browser_page() as page:
        watch = browser.watch_console(page)
        page.add_init_script(CHOOSE)
        page.add_init_script("localStorage.setItem('orberad.view', JSON.stringify('graph'))")
        page.goto(server.pair_link)
        expect(page.locator("html")).to_have_attribute("data-look", "calm")
        nodes = page.locator(".graph-svg .nd")
        expect(nodes).to_have_count(2)
        waits = page.locator(f'.graph-svg [data-ref="{asking["ref"]}"].w-waiting_input')
        expect(waits).to_be_attached(timeout=20000)
        fill = "el => getComputedStyle(el).fill"
        other = page.locator(f'.graph-svg [data-ref="{quiet["ref"]}"] .core')
        assert waits.locator(".core").evaluate(fill) != other.evaluate(fill)
        other.click()
        page.locator('.graph-controls [aria-label="Turning selection border"]').click()
        expect(page.locator(".graph-svg .cyb")).to_have_count(1)
        browser.assert_clean(watch)
