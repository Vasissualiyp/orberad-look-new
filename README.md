# orberad-look-new

<img src="docs/orberad.svg" align="right" width="72" alt="The logo of Orberad">

A second design for the web app of [Orberad](https://github.com/Vasissualiyp/orberad), called **Calm**: a quiet map where
only what needs you is strongly coloured. You choose it like a theme.

<img src="docs/screenshots/graph-calm.png" width="800" alt="The graph in the Calm design: neutral discs, with tinted and ringed agents where one needs you">

## What it does

- **Graph.** No agent is filled with its machine's colour. An agent waiting for a permission or an
  answer gets a tint of its state's colour and a 3 px ring; a finished one a light green tint until
  it is seen; working agents a thin neutral ring. Groups keep their hue, faint; "Ungrouped" has only
  a dashed outline. The kind letter takes the machine's colour, toned down. Agents are drawn larger.
- **Shell.** The counts in the rail and on the phone's ribbon are neutral, except the inbox, which
  takes the colour of a permission request.
- **List.** A state word is coloured only for a permission request, a question, an error or a usage
  limit; a card that waits for you, or has an error, gets a coloured bar and a light tint.
- **Chat.** The Conversation, Screen and History switches and the model button are neutral.
- **Turning selection border** (off by default): a ring that turns slowly around the one selected
  agent. It stands still when your system asks for reduced motion.
- Works in light and dark and on phones. When it is not chosen, the page does not fetch its
  stylesheets and looks as before. Circles, positions and saved places are the same in both.

The base design, for comparison:

<img src="docs/screenshots/graph-base.png" width="660" alt="The same graph in the base design: agents filled with their machine's colour">

## What you need

- [Orberad](https://github.com/Vasissualiyp/orberad) with plugin interface 1.12 or newer (below 2).
- No program, service or Python package. No other plugin.
- Relative colours (`oklch(from ...)`) make the toned-down group colours exact; a browser without
  them shows the groups' own colours, still faint.

## Install

1. [Install Orberad](https://github.com/Vasissualiyp/orberad#install).
2. Add the plugin:

   ```sh
   orberad plugin add https://github.com/Vasissualiyp/orberad-look-new
   ```

3. Restart the server and reload the page: `orberad web restart`.
4. See that it works: in the About dialog (desktop) or the More sheet (phone), **Design** offers **Calm**.

### From a checkout

Name the folder in the config file in place of `orberad plugin add`, then restart the server:

```toml
[plugins]
paths = ["~/src/orberad-look-new"]
```

### Update, switch off, remove

```sh
orberad plugin update look-new      # for a plugin added from git
orberad plugin disable look-new     # `orberad plugin enable look-new` turns it on again
orberad plugin remove look-new      # keeps your settings; --purge deletes its stored data too
orberad web restart                    # after any of these
```

A checkout named in `[plugins] paths` is updated with `git pull` and removed by taking it out of the
file. More: [plugins in Orberad](https://github.com/Vasissualiyp/orberad/blob/main/docs/plugins.md).

## Use it

1. Open the About dialog (desktop) or the More sheet (phone) and choose **Design → Calm**. Or type
   `look calm` in the command palette; `look base` goes back. The page loads again; light and dark
   still follow your brightness choice.

   <img src="docs/screenshots/graph-calm-dark.png" width="660" alt="The Calm graph in the dark theme">

2. The list and the chat are quieter too: only the card that waits for you is tinted.

   <img src="docs/screenshots/chat-calm.png" width="660" alt="The list and a chat in the Calm design: one card asks for permission and is tinted">

3. On a phone the graph is the same map.

   <img src="docs/screenshots/graph-phone.png" width="300" alt="The Calm graph on a phone">

4. The turning selection border is a switch in the graph's toolbar, or under More → Graph on a
   phone. It is shown only while Calm is chosen.

If the look ever breaks the page, open it with `?look=base` at the end of the address: the base
design shows once, and your choice is kept. `orberad plugin disable look-new` switches it off; a page that
had Calm chosen falls back to the base design.

The pictures show made-up data.

## Settings

The plugin has no server settings: nothing in `config.toml` and nothing on the Settings page.

| Setting | Where | Default | Meaning |
| --- | --- | --- | --- |
| Design | this device (`localStorage` `orberad.look`, kept by Orberad) | Base | `calm` chooses this look |
| Turning selection border | this device (`localStorage` `orberad.settings.look-new`, key `cyber`) | off | the turning ring around the selected agent |

Both are choices of one browser, as light and dark are. No setting names a command, file or address.

## Graph sizes

The look draws the graph with these sizes (Orberad clamps each to its range):

| Size | Calm | Base |
| --- | --- | --- |
| Agent radius | 16.5 | 14 |
| Subagent radius | 7 | 8 |
| Project radius | 24 | 22 |
| Name size (px) | 11 | 12 |
| Name length (characters) | 18 | 20 |
| Names shown from zoom | 0.5 | 0.5 |
| Kind letter from zoom | 1.0 | 1.2 |
| Highest zoom of a fit | 2.0 | 1.8 |

Names are a pixel smaller and cut two characters sooner, so that about as many fit between the larger agents as in
the base. They hide at the same zoom as in the base: below it, the names of agents are not kept off the names of the
circles.

## Privacy and security

Presentation only. The plugin adds no route, server setting or worker, reads no agent text and sends nothing
anywhere. It ships four stylesheets, four small scripts and one icon, served by your own server. A viewer device may
choose the look like the owner's: it is a choice of that browser. It bundles no font: the system's fonts are used.

## Limits / not verified yet

- Checked in a test browser (Chromium) with made-up agents. Firefox, Safari and a real phone have
  not been tried.

## Development

With Orberad installed with its `[dev]` extra (`pip install -e 'orberad[dev]'`) and Node's packages of
Orberad in `node_modules`:

```sh
python -m pytest                    # unit, contract and browser tests
scripts/check fast                  # formatting, lint, unit and node tests
scripts/check e2e tests/e2e         # browser tests (Playwright with Chromium)
orberad plugin check .                 # the tree as the plugin manager sees it
```

`LOOK_SHOTS=DIR` keeps the pictures that `tests/e2e/test_look.py::test_screens` takes, the look and the base side by
side. To try it by hand, load the checkout with a home of its own:

```sh
ORBERAD_HOME=$(mktemp -d) PYTHONPATH=src ORBERAD_CONTRIB=orberad_look_new:contributor \
  orberad web serve --fixture --crowd 40
```

## Licence

AGPL-3.0-or-later, see [LICENSE](LICENSE).
