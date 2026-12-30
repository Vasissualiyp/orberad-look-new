"""The base boots with the plugin and the look is made of files the plugin ships."""

from __future__ import annotations

from pathlib import Path

from agentctl_core.testing import plugins

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "src" / "actl_look_new" / "static"


def test_the_plugin_keeps_the_contract():
    assert plugins.contract(ROOT) == []


def test_the_base_starts_with_the_look():
    booted = plugins.boot_with(ROOT)
    assert plugins.report_of(booted, "look-new").status == "ok"
    theme = next(t for t in booted.points.items("core.themes") if t.id == "calm")
    bundle = next(b for b in booted.points.items("core.assets") if b.owner == "look-new")
    assert theme.kind == "look"
    files = (theme.css, *theme.extra, *theme.light, *theme.dark)
    assert files == ("look.css", "graph.css", "light.css", "dark.css")
    for name in (*files, *bundle.entries):
        assert (STATIC / name).is_file(), name
    assert Path(bundle.directory) == STATIC
    # linked by the look alone, never on every page
    assert bundle.css == ()


def test_nothing_on_the_server_but_the_files_and_the_look():
    """No route, setting, worker or tool: nothing a page or an agent could call, run or read."""
    from types import SimpleNamespace

    from actl_look_new import contributor

    named: list[str] = []
    record = SimpleNamespace(contribute=lambda name, _item: named.append(name))
    contributor.register(SimpleNamespace(points=record))
    assert sorted(named) == ["core.assets", "core.themes"]
