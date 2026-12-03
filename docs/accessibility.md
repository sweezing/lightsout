# Accessibility

Lights Out is used late at night, often on a phone, sometimes by people who
are tired or upset. It should work with a keyboard, with a screen reader, at
large text sizes and for readers who turn off motion. This page lists what
the front end does for that and how it was checked.

## What the app does

### Keyboard

| Where | Keys |
|---|---|
| Anywhere | `N` opens the composer |
| Feed | `Tab` reaches each card. On a card, `Page Down` / `Page Up` (or `J` / `K`) move to the next or previous card in reading order |
| Canvas | Arrow keys pan, `+` / `-` zoom, `0` goes back to the centre. Tabbing to a card that is off screen moves the camera to it |
| Report menu (`⋯`) | Opens with focus on the first reason. `↑` / `↓`, `Home` / `End` move between reasons. `Esc` or `Tab` closes it and returns focus to `⋯`. A click outside also closes it |
| Composer and support panel | Focus moves into the panel and stays there while it is open. `Esc` closes it and focus goes back to the button that opened it |
| Placing a card | Focus moves to "Put it in the middle", so the card can be placed without a mouse |

`Ctrl` / `Cmd` shortcuts are left to the browser, so `Cmd -` / `Cmd +`
still zoom the page.

The feed is a Pinterest-style layout: cards are packed into columns, so the
order in the page source is column by column. The feed follows the
[ARIA feed pattern](https://www.w3.org/WAI/ARIA/apg/patterns/feed/): each
card carries its position in reading order (`aria-posinset`, `aria-setsize`),
and `Page Down` / `Page Up` follow that order, not the columns.

### Screen readers

- The page has a heading (`Lights Out`) and a labelled `Controls` bar.
- Each card is an `article` named "Anonymous card, 13 min ago". There is no
  author to announce by design.
- The Feed / Canvas switch uses `aria-pressed` buttons.
- The composer's text box is named by the dialog title and described by the
  character counter. The counter is only announced when 20 characters or
  fewer are left, so typing does not trigger an announcement on every key.
- The support panel moves focus to its heading, so the message is read
  first. Links to helplines say that they open in a new tab.
- New-card toasts and loading messages are `role="status"` live regions.

### Vision and motion

- All text meets WCAG AA contrast (4.5:1). The dim grey used for times, the
  live badge and the end-of-feed message was `#5f6880` (3.1:1 on a card) and
  is now `#8089a0` (4.8:1).
- Page zoom is no longer blocked (`maximum-scale` removed from the viewport).
  The canvas still handles its own pinch, because it sets `touch-action: none`.
- The "Add a photo" control used `display: none` on its file input, which
  took it out of the keyboard order. The input is now visually hidden but
  focusable, and the label shows a focus ring.
- The `⋯` button is at least 24 px high (WCAG 2.2, 2.5.8).
- With `prefers-reduced-motion: reduce`: no glow animation on new cards, no
  lift on hover, and scrolling back to the top after posting is instant.

## How it was checked

Checked on 3 December 2026 with headless Chrome and
[axe-core](https://github.com/dequelabs/axe-core) 4 (the engine Lighthouse
uses for its accessibility score), rules for WCAG 2.0, 2.1 and 2.2 A/AA plus
best practices. The front end ran on its own (`next start`) with the API
mocked, so the screens showed real seed cards.

| Screen | Before | After |
|---|---|---|
| Feed | 2 rules failed: contrast (20 elements), zoom blocked | 0 |
| Composer open | 2 rules failed: contrast, zoom blocked | 0 |
| Support panel | 2 rules failed: contrast, zoom blocked | 0 |
| Canvas | 2 rules failed: contrast (13 elements), zoom blocked | 0 |

A scripted browser run also checked each keyboard behaviour in the table
above (27 checks, all passing), including reduced motion and a 390 px phone
width.

Not covered yet:

- Testing with a real screen reader (VoiceOver on iPhone, NVDA on Windows).
  Automated tools catch roughly a third to a half of real problems.
- Frame rate while panning on a mid-range Android phone (Feature 2 target).
- A Lighthouse run on the full Docker stack. To run it: start the app,
  open http://localhost:8080 in Chrome, DevTools → Lighthouse →
  Accessibility.
