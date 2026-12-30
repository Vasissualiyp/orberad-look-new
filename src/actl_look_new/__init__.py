"""A second design for the web app: calmer colours, larger agents, readable names."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from agentctl_core.kernel.contrib import AssetBundle, Theme

STATIC = Path(__file__).parent / "static"


class Contributor:
    id = "look-new"
    owner = "look-new"
    requires: tuple[str, ...] = ()
    optional: tuple[str, ...] = ()

    def register(self, api: Any) -> None:
        """The files, and the look made of them. Its stylesheets load only when it is chosen."""
        api.points.contribute(
            "core.assets",
            AssetBundle(self.owner, str(STATIC), entries=("look.js",), surface="app"),
        )
        api.points.contribute(
            "core.themes",
            Theme(
                "calm",
                "Calm",
                "look.css",
                kind="look",
                extra=("graph.css",),
                light=("light.css",),
                dark=("dark.css",),
            ),
        )


contributor = Contributor()
