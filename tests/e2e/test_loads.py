"""The page loads with the plugin and without errors."""

from __future__ import annotations

from e2e.conftest import opened


def test_the_page_loads(server):
    with opened(server, look=False) as page:
        page.locator(".card[data-ref]").first.wait_for()
        assert page.locator("html").get_attribute("data-look") == "base"
