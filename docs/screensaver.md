# Screensaver
WallPanel offers a screensaver that presents a media slideshow.
Images, videos and websites are supported as media content.

!!! tip
    By default, tapping the right or left edge shows the next or previous item and continues playback in that direction.
    You can also swipe left for the next item or right for the previous item.

## Screensaver buttons

Set `screensaver_buttons` in your dashboard's `wallpanel` YAML or in a WallPanel profile. The list replaces the two default edge buttons. When omitted, the invisible edge buttons each cover 15% of the screen width by default. Set `screensaver_buttons: []` to remove the buttons and keep swipe navigation and the usual background-tap behavior.

```yaml
wallpanel:
  stop_screensaver_on_mouse_move: false
  screensaver_buttons:
    - position: { left: 0, top: 0 }
      size: { width: '15%', height: '100%' }
      invisible: true
      aria_label: Previous photo
      tap_action:
        action: previous-item
        change_playback_direction: true

    - position: { right: 12px, bottom: 100px }
      size: { width: 56px, height: 56px }
      icon: mdi:chevron-right
      aria_label: Next photo
      style:
        background: 'rgba(0, 0, 0, 0.45)'
        border-radius: 50%
      tap_action:
        action: next-item

    - position: { left: '50%', bottom: 100px }
      size: { width: 128px, height: 64px }
      icon: mdi:lightbulb-outline
      label: Dim lights
      style:
        transform: 'translate(-50%, 0%)'
      tap_action:
        action: perform-action
        perform_action: light.turn_on
        target:
          entity_id: light.living_room
        data:
          brightness_pct: 25
```

| Option | Description |
| --- | --- |
| `position` | `top`, `right`, `bottom`, and `left` offsets from the screensaver edges. The default corner is top left. |
| `size` | `width` and `height`. Buttons size to their contents by default. Give an invisible button both dimensions to define its touch area. |
| `icon` | A Home Assistant icon such as `mdi:chevron-right`. |
| `label` | Visible button text. |
| `aria_label` | Accessible name for an icon-only or invisible button. Defaults to the label or the action name. |
| `style` | CSS properties for the button's appearance, such as `background`, `color`, `font-size`, and `border-radius`. |
| `invisible` | Hides the button's appearance and contents while keeping it active. Keyboard focus shows an outline. |
| `tap_action` | Required action to run on click, tap, Enter, or Space. |

Use numbers for pixels or CSS strings such as `'15%'`, `56px`, or `2rem` in `position` and `size`. Later buttons sit above earlier ones by default. Interactive cards and dialogs take precedence over buttons. The default edge buttons are hidden for interactive iframes. Custom buttons can cover specific parts of an iframe.

| `tap_action.action` | Behavior |
| --- | --- |
| `previous-item` / `next-item` | Show the previous or next media item. Add `change_playback_direction: true` to continue playback in that direction, as the default edge buttons do. |
| `next-folder` | With [`media_order: random_path`](media-sources.md#random-path-order), skip to the first item in the next folder in the shuffled order. The action has no effect when only one folder contains eligible media. |
| `toggle-pause` | Pause or resume the slideshow. |
| `stop-screensaver` | Return to the dashboard. |
| `perform-action` | Run a Home Assistant action using `perform_action` and optional `target` and `data` mappings. Use a Home Assistant script for multiple steps. |

For mouse use, set `stop_screensaver_on_mouse_move: false` so you can move the pointer to a button without dismissing the screensaver.

For an invisible next-folder button across the bottom of the screen, add this button to your list:

```yaml
wallpanel:
  media_order: random_path
  screensaver_buttons:
    - position: { left: 0, bottom: 0 }
      size: { width: '100%', height: '10%' }
      invisible: true
      aria_label: Next folder
      tap_action:
        action: next-folder
```

### Migrate the legacy touch zones

`touch_zone_size_previous_image` and `touch_zone_size_next_image` are deprecated. WallPanel still uses their widths when `screensaver_buttons` is omitted. Explicit use logs a deprecation warning once per page load.

For example, replace these settings:

```yaml
wallpanel:
  touch_zone_size_previous_image: 15
  touch_zone_size_next_image: 15
```

with these buttons:

```yaml
wallpanel:
  screensaver_buttons:
    - position: { left: 0, top: 0 }
      size: { width: '15%', height: '100%' }
      invisible: true
      tap_action:
        action: previous-item
        change_playback_direction: true

    - position: { right: 0, top: 0 }
      size: { width: '15%', height: '100%' }
      invisible: true
      tap_action:
        action: next-item
        change_playback_direction: true
```

Copy each old width as a percentage, for example `20` becomes `'20%'`. Keep `change_playback_direction: true` so playback continues in the direction of the last tap. If a zone was set to `0`, omit its button. Use `screensaver_buttons: []` if both zones were disabled.

## Screensaver entity
You can create an input_boolean helper in HA and set `screensaver_entity` to this entity id.
When the screensaver starts this input_boolean will be set to `on` and to `off` when the screensaver stops.
It is also possible to start and stop the screensaver by changing this input_boolean.

You can use the screensaver entity in an automation to switch the screensaver on and off.
For example, if you want to turn off the screensaver when a motion sensor detects movement, you can do this:

1. Create an Switch Helper (input_boolean) in HA, name it `kitchen_wallpanel_screensaver` for example.
2. Set the `screensaver_entity` in the wallpanel configuration:
```yaml
wallpanel:
  screensaver_entity: input_boolean.kitchen_wallpanel_screensaver
```
3. Create an automation in HA that turns off the entity `input_boolean.kitchen_wallpanel_screensaver` to disable the screensaver:
```yaml
...
- action: input_boolean.turn_off
  target:
    entity_id: input_boolean.kitchen_wallpanel_screensaver
```

!!! Tip
    If you have several wallpanels, you should use a separate Switch Helper (input_boolean) for each wallpanel.
    You can use [Configuration placeholders](configuration.md#dynamic-configuration-using-placeholders) or [Profiles](configuration.md#profiles) for this.

## Underlay mode (Blazely fork)
With `screensaver_underlay: true` the screensaver media is shown **behind** the live dashboard instead of covering it,
so cards stay visible and interactive on top of the slideshow.

```yaml
wallpanel:
  enabled: true
  screensaver_underlay: true
  screensaver_start_navigation_path: /home-panel/kitchen
```

### Sections during the screensaver
Each section of a sections view is in one of three states:

| State | Section configuration |
| ----- | --------------------- |
| Hidden while the screensaver runs *(default)* | nothing |
| Always visible | `wallpanel_screensaver: show` |
| Visible only while the screensaver runs | `wallpanel_screensaver: only` |

```yaml
# Always visible (e.g. a clock)
- type: grid
  wallpanel_screensaver: show
  cards: ...

# Visible only while the screensaver runs
- type: grid
  wallpanel_screensaver: only
  cards: ...
```

The switching is done by Home Assistant's own visibility logic. WallPanel answers the media query
`(wallpanel-screensaver)` itself: it matches while the screensaver runs. For default sections, WallPanel adds
`not screen (wallpanel-screensaver)` to the visibility conditions it hands to the section, and for
`wallpanel_screensaver: only` sections a `screen (wallpanel-screensaver)` condition (wrapped in an equivalent `and`
condition, so that Home Assistant subscribes it to WallPanel's media query even if the section was rendered before
WallPanel loaded). Your stored dashboard configuration is not changed. Sections keep their other visibility
conditions, and edit mode shows every section.

Without WallPanel the media query does not match, so sections show their normal (screensaver off) state, and
`wallpanel_screensaver: only` sections are visible like any other section. To keep a screensaver-only section hidden
even before WallPanel has loaded (for example on a slow device where it could otherwise show briefly while the page
loads), also give it the condition natively:

```yaml
- type: grid
  wallpanel_screensaver: only
  visibility:
    - condition: screen
      media_query: "(wallpanel-screensaver)"
  cards: ...
```

The view header and footer follow the same rule: put `wallpanel_screensaver: show` or `wallpanel_screensaver: only`
in the view's `header` or `footer` configuration, or leave it out to hide it while the screensaver runs. They are
faded with opacity, so the layout does not change.

```yaml
header:
  wallpanel_screensaver: show
  card:
    type: markdown
    content: "# Welcome home"
footer:
  card:
    type: custom:navbar-card
```

`screensaver_entity` is optional in underlay mode. It still reflects and controls the screensaver state, for example
for automations, but the dashboard layout no longer depends on it.

### Styling during the screensaver
`screensaver_underlay_style` adds CSS to the dashboard's `hui-root` element. CSS custom properties set on
`:host` reach every card, so this is the place to restyle cards while the screensaver runs, for example a
theme's card background variable.

- `:host([wallpanel-underlay-background-hidden])` matches while the screensaver runs (from the moment the
  backgrounds start fading out until they start fading back in).
- `--wallpanel-screensaver` is a number that goes from `0` to `1` over the background fade when the
  screensaver starts, and back when it stops. Use it in `calc()` to fade values smoothly; a rule under the
  attribute above switches at once.

Example for the Frosted Glass Lite themes: make the card glass less see-through during the screensaver at
about the same shade (lighter colour, higher opacity), fading with the backgrounds:

```yaml
wallpanel:
  screensaver_underlay: true
  screensaver_underlay_style: |
    :host {
      --ha-card-glass-tint: rgba(
        calc(28 + 16 * var(--wallpanel-screensaver)),
        calc(29 + 16 * var(--wallpanel-screensaver)),
        calc(33 + 17 * var(--wallpanel-screensaver)),
        calc(0.54 + 0.24 * var(--wallpanel-screensaver)));
    }
```

Only numbers can fade. Images (textures, gradients) in such a rule switch at once.

### Events for cards
When an underlay screensaver stops, WallPanel fires a `wallpanel-screensaver-stopping` event on `window`
before it switches the sections back. `event.detail.switchTime` is the content fade time in seconds (`0` when
the screensaver stops at once). A card can listen for it to start its own exit animation together with the
fade, instead of waiting for the `(wallpanel-screensaver)` media query to change.

```js
window.addEventListener("wallpanel-screensaver-stopping", (event) => {
  const seconds = event.detail.switchTime;
  // start fading out screensaver-only content over `seconds`
});
```

Avoid `backdrop-filter` (blur) on cards: with a moving slideshow behind them it is recalculated on every
frame and is expensive on low-power devices.

### Transitions

- **Start:** the first media item is loaded while the dashboard is still unchanged. The media is then revealed by fading
  Home Assistant's own panel and view backgrounds out over it, while the sections that are hidden during the
  screensaver fade out and the sections shown only during the screensaver fade in.
- **Stop:** the backgrounds fade back in over the media while the sections are switched back the same way.
- Always visible sections are never faded.
- Every start and stop fades, including ones triggered by `screensaver_entity` or the `start` / `stop`
  [commands](configuration.md#commands-from-home-assistant).

!!! note
    Home Assistant 2026.11 made `home-assistant-main` an isolated stacking context while leaving it `display: inline`.
    Firefox does not layer the content of such an element correctly, which put the media on top of most cards.
    Underlay mode sets `home-assistant-main` to `display: block` to avoid this. This does not change the layout.

!!! note
    `screensaver_underlay` is applied when WallPanel starts. Reload the page after changing it.

## Unloading cards during the screensaver (Blazely fork)
Home Assistant keeps the cards of a hidden section connected, so they keep working while the screensaver
covers them. For most cards that costs nothing, but a live camera card keeps receiving and decoding its
stream, which can keep a low-power tablet busy the whole time the screensaver runs.

`unload_cards_while_screensaver` lists card types to take out of the page while the screensaver runs:

```yaml
wallpanel:
  unload_cards_while_screensaver:
    - custom:advanced-camera-card
```

- Cards are matched by their `type`, as written in the dashboard (not case-sensitive), including cards inside stacks.
- WallPanel checks once a second while the screensaver runs, so cards on a view it navigates to are unloaded too.
- When the screensaver stops, every card goes back where it was and starts again (a camera reconnects in about a second).
- A card that should stay on screen during the screensaver (for example in a `wallpanel_screensaver: show` section)
  is unloaded too if its type is listed, so only list types you don't want shown on the screensaver.

## Tracking the current displayed media in an entity
You can create an input_text helper in HA and set the configuration option `image_url_entity` to this entity id.
Make sure that the maximum length is not too short so that the image URL fits in (note that the default maximum length for input_text helpers created from the HA web interface is 100 characters, but you can create your own input_text in `configuration.yaml` of maximum length 255). In case the image path is too long for the helper, you will get a warning in HA logs (sounding like `Invalid value: ... (length range 0 - 100)`) and the entity will not get updated.
When the screensaver changes the active image, the URL of the new image is stored in this entity.
