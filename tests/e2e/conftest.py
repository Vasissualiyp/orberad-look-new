"""The web app with the plugin in a real browser, over the fixture fleet of the base."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pytest

pytest.importorskip("playwright.sync_api")

from agentctl_core.testing import browser, plugins, web

ROOT = Path(__file__).resolve().parents[2]

# chooses once for each tab, so that a later choice on the page survives a reload
CHOOSE = """(() => {
  if (sessionStorage.getItem('chosen')) return;
  sessionStorage.setItem('chosen', '1');
  localStorage.setItem('actl.look', 'calm');
})();"""


@contextmanager
def served(home: Path, *more: str) -> Iterator[Any]:
    """A fixture server that loads the plugin from this tree."""
    env = {"ACTL_HOME": str(plugins.home_with(ROOT, home))}
    serve = ("--fixture", "--seed", "0", "--clock", "manual", *more)
    with web.ServerProcess(*serve, env=env) as server:
        yield server


@contextmanager
def opened(
    server: Any,
    size: Any = browser.DESKTOP,
    theme: str = "light",
    *,
    look: bool = True,
    requests: list[str] | None = None,
    **options: Any,
) -> Iterator[Any]:
    """A paired page on the list, its console checked at the end."""
    with browser.browser_page("chromium", size, theme, **options) as page:
        watch = browser.watch_console(page)
        if look:
            page.add_init_script(CHOOSE)
        if requests is not None:
            page.on("request", lambda request: requests.append(request.url))
        browser.paired_page(server, page)
        yield page
    browser.assert_clean(watch)


@pytest.fixture
def server(tmp_path: Path) -> Iterator[Any]:
    with served(tmp_path / "home") as running:
        yield running
