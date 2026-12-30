"""The calm look in a real browser, over the fixture fleet of the base."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

import pytest

pytest.importorskip("playwright.sync_api")

from orberad.testing import browser
from orberad.web.fixture import agent_refs

from e2e.conftest import opened, served

# read at import: the isolation of each test drops variables it does not know
SHOTS = os.environ.get("LOOK_SHOTS")
TOGGLE = "Turning selection border"
LAYER = '.graph-svg [data-layer="look-new.cyber"]'

COLOUR = """(name) => {
  const probe = document.body.appendChild(document.createElement('i'));
  probe.style.color = `var(${name})`;
  const found = getComputedStyle(probe).color;
  probe.remove();
  return found;
}"""

STILL = """() => {
  const moving = document.querySelectorAll('.graph-camera, .graph-svg .nd, .graph-svg .gc');
  const now = [...moving].map((el) => el.getAttribute('transform')).join();
  const same = window.__places === now;
  window.__places = now;
  return same;
}"""

NAMES = """() => [...document.querySelectorAll('.graph-svg .nd .name')].filter((el) => {
  const style = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  return style.display !== 'none' && style.visibility !== 'hidden'
    && Number(style.opacity) > 0 && box.width > 0 && box.height > 0;
}).length"""

# agent names that lie on the name of a circle or a project
CROSSING = """() => {
  const seen = (el) => {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden'
      && Number(style.opacity) > 0 && box.width > 0 && box.height > 0 ? box : null;
  };
  const all = (selector) => [...document.querySelectorAll(selector)].map(seen).filter(Boolean);
  const titles = all('.graph-svg .circle-name, .graph-svg .project-name');
  const meet = (a, b) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  return all('.graph-svg .nd .name').filter((name) => titles.some((t) => meet(name, t))).length;
}"""

WIDTHS = """() => [...document.querySelectorAll('.graph-svg .nd:not(.sub) .core')]
  .map((el) => el.getBoundingClientRect().width).sort((a, b) => a - b)"""


def show_graph(page: Any) -> None:
    page.evaluate("() => localStorage.setItem('orberad.view', JSON.stringify('graph'))")
    page.reload()
    page.locator(".graph-svg .nd").first.wait_for()
    page.wait_for_function(STILL, polling=200)


def fit(page: Any, phone: bool = False) -> None:
    if phone:
        page.locator('.ribbon [data-slot="fit"]').click()
    else:
        page.locator(".graph-svg").focus()
        page.keyboard.press("0")
    page.wait_for_function(STILL, polling=200)


def colour(page: Any, token: str) -> str:
    return page.evaluate(COLOUR, token)


def style(locator: Any, name: str) -> str:
    return locator.evaluate("(el, name) => getComputedStyle(el).getPropertyValue(name)", name)


def alpha(value: str) -> float:
    found = re.search(r"/\s*([\d.]+)\)$|^rgba\(.*,\s*([\d.]+)\)$", value)
    return float(found.group(1) or found.group(2)) if found else 1.0


def node(page: Any, ref: str) -> Any:
    return page.locator(f'.graph-svg [data-ref="{ref}"]')


def card(page: Any, ref: str) -> Any:
    return page.locator(f'.card[data-ref="{ref}"]')


def centre(locator: Any) -> tuple[float, float]:
    box = locator.bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def test_base_is_untouched_when_not_chosen(tmp_path):
    requests: list[str] = []
    with served(tmp_path / "home") as server, opened(server, look=False, requests=requests) as page:
        show_graph(page)
        disabled = page.eval_on_selector_all(
            "link[data-look='calm']", "links => links.map(link => link.disabled)"
        )
        assert disabled and all(disabled)
        assert not [url for url in requests if "look.css" in url]
        assert page.locator("html").get_attribute("data-look") == "base"
        core = page.locator('.graph-svg .nd[data-ref^="box1/"] .core').first
        hexed = core.get_attribute("fill").lstrip("#")
        red, green, blue = (int(hexed[at : at + 2], 16) for at in (0, 2, 4))
        assert style(core, "fill") == f"rgb({red}, {green}, {blue})"


def test_calm_map_colours_only_what_needs_you(tmp_path):
    with served(tmp_path / "home") as server, opened(server) as page:
        show_graph(page)
        assert page.locator("html").get_attribute("data-look") == "calm"
        plain = colour(page, "--lk-node")
        working = page.locator(".graph-svg .nd.w-working:not(.stale) .core").first
        assert style(working, "fill") == plain
        asking = node(page, agent_refs()["permission"])
        assert style(asking.locator(".core"), "fill") != plain
        ring = asking.locator(".ring")
        assert float(style(ring, "stroke-width").removesuffix("px")) >= 3
        assert style(ring, "vector-effect") == "non-scaling-stroke"
        disc = page.locator(".graph-svg .gc:not(.ungrouped) .disc").first
        assert alpha(style(disc, "fill")) * float(style(disc, "fill-opacity")) <= 0.1


@pytest.mark.parametrize("phone", [False, True], ids=["desktop", "phone"])
def test_names_readable_at_the_fitted_view(tmp_path, phone):
    size = browser.PHONE if phone else browser.DESKTOP
    with served(tmp_path / "home", "--crowd", "40") as server, opened(server, size) as page:
        show_graph(page)
        fit(page, phone)
        names, widths = page.evaluate(NAMES), page.evaluate(WIDTHS)
        crossing = page.evaluate(CROSSING)
        page.goto(page.url.split("?")[0] + "?look=base")
        page.locator(".graph-svg .nd").first.wait_for()
        fit(page, phone)
        plain_names, plain_widths = page.evaluate(NAMES), page.evaluate(WIDTHS)
    # no agent's name lies across the name of a group or a project
    assert crossing == 0
    # larger agents leave less room between them: most of the base's names must still find it
    assert names >= 0.8 * plain_names
    if not phone:
        assert names > 0
    assert widths[len(widths) // 2] >= 1.15 * plain_widths[len(plain_widths) // 2]


def test_list_and_shell_are_quieter(tmp_path):
    refs = agent_refs()
    with served(tmp_path / "home") as server, opened(server) as page:
        agents = page.locator(".nav-item[data-page='agents'] .rail-count")
        assert style(agents, "background-color") == colour(page, "--surface-2")
        inbox = page.locator(".nav-item[data-page='inbox'] .rail-count")
        assert style(inbox, "background-color") == colour(page, "--w-needs_permission")
        asking = card(page, refs["permission"])
        shadow = style(asking, "box-shadow")
        assert colour(page, "--w-needs_permission") in shadow and "inset" in shadow
        word = card(page, refs["stream"]).locator(".card-meta .word")
        assert style(word, "color") == colour(page, "--muted")


def test_turning_border_is_an_option(tmp_path):
    ref = agent_refs()["stream"]
    with served(tmp_path / "home") as server, opened(server) as page:
        show_graph(page)
        node(page, ref).locator(".core").click()
        page.locator(".chat-title").wait_for()
        assert page.locator(".cyb").count() == 0
        toggle = page.locator(f'.graph-controls [aria-label="{TOGGLE}"]')
        toggle.click()
        page.locator(f"{LAYER} .cyb").wait_for(state="attached")
        assert toggle.get_attribute("aria-pressed") == "true"
        assert page.locator(f"{LAYER} .cyb").count() == 1
        page.wait_for_function(STILL, polling=200)
        ring = centre(page.locator(f"{LAYER} .cyb-a .cyb-box"))
        assert ring == pytest.approx(centre(node(page, ref).locator(".core")), abs=2)
        page.reload()
        page.locator(f"{LAYER} .cyb").wait_for(state="attached")


def test_turning_border_on_a_phone(tmp_path):
    with served(tmp_path / "home") as server, opened(server, browser.PHONE) as page:
        show_graph(page)
        page.locator('.ribbon [data-slot="more"]').click()
        box = page.locator(".more-graph").get_by_label(TOGGLE)
        assert not box.is_checked()
        box.check()
        kept = page.evaluate("() => localStorage.getItem('orberad.settings.look-new')")
        assert kept == '{"cyber":true}'


def test_turning_border_stands_still_with_reduced_motion(tmp_path):
    ref = agent_refs()["stream"]
    keep = """() => localStorage.setItem('orberad.settings.look-new', '{"cyber":true}')"""
    with served(tmp_path / "home") as server, opened(server, reduced_motion="reduce") as page:
        page.evaluate(keep)
        show_graph(page)
        node(page, ref).locator(".core").click()
        layer = page.locator(f"{LAYER} .cyb-a")
        layer.wait_for(state="attached")
        assert style(layer, "animation-name") == "none"


def test_leaving_with_look_base(tmp_path):
    with served(tmp_path / "home") as server, opened(server) as page:
        page.goto(page.url + "?look=base")
        page.locator("html[data-look='base']").wait_for()
        assert page.evaluate("() => localStorage.getItem('orberad.look')") == "calm"


def test_design_switch_in_about(tmp_path):
    with served(tmp_path / "home") as server, opened(server) as page:
        page.locator(".rail").get_by_role("button", name="About").click()
        page.get_by_role("radiogroup", name="Design").get_by_role("radio", name="Base").click()
        page.locator("html[data-look='base']").wait_for()


@pytest.mark.parametrize("theme", ["light", "dark"])
@pytest.mark.parametrize("device", ["desktop", "phone"])
def test_screens(tmp_path, device, theme):
    """Pictures for a person to compare; kept in $LOOK_SHOTS."""
    phone = device == "phone"
    size = browser.PHONE if phone else browser.DESKTOP
    out = Path(SHOTS or tmp_path / "shots")
    out.mkdir(parents=True, exist_ok=True)
    refs = agent_refs()
    for look, prefix in ((True, "look"), (False, "look-base")):
        home = tmp_path / prefix
        crowd = served(home, "--crowd", "40")
        with crowd as server, opened(server, size, theme, look=look) as page:
            card(page, refs["permission"]).click()
            page.locator(".chat-title").wait_for()
            page.screenshot(path=out / f"{prefix}-list-{device}-{theme}.png")
            page.goto(page.url.split("/app/")[0] + "/app/agents")
            show_graph(page)
            fit(page, phone)
            page.screenshot(path=out / f"{prefix}-graph-{device}-{theme}.png")
