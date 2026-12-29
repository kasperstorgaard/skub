# Shuffle icon, 4 px bigger

The Shuffle icon beside the title is a touch small. It is `1em` of the page's fluid text size (15.4 px at 390 wide, 17.6 px on desktop).

Make the glyph 4 px bigger (`calc(1em + 4px)`: 19.4 px / 21.6 px). The scale has no icon step that is 2–4 px bigger at both widths (`1.25rem` would be +4.6 px on a phone), so it adds 4 px.

Non-goals: the button's box, position, colour, copy and behaviour, and the title row's layout, stay as they are.
