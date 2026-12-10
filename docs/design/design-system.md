# Malleable design system

These generated concepts establish the visual specification for the first Malleable app. App labels, controls, graph nodes and data remain real HTML/SVG UI; the concept images are references, not shipped screens.

## Accepted concepts

### Edit Mode

![Edit Mode concept](concepts/edit-mode.png)

### Display Mode

![Display Mode concept](concepts/display-mode.png)

### Mobile Display Mode

![Mobile Display Mode concept](concepts/display-mobile.png)

### Dev Mode

![Dev Mode concept](concepts/dev-mode.png)

## Tokens

| Token | Value | Use |
|---|---|---|
| Canvas | `#FFFFFF` | Graph and Display backgrounds |
| Rail | `#F4F6F9` | Component library and inspector panels |
| Text | `#111827` | Primary labels and content |
| Muted text | `#526071` | Supporting text and secondary labels |
| Border | `#D3DAE4` | Panel dividers, fields and tables |
| Accent | `#145DFF` | Selection, active mode, graph edges and primary result |
| Grid | `#E8EDF4` | Low-contrast editor dot grid |

Typography uses the system UI stack with an Inter/Geist-like compact product feel. The app bar is 56px tall on desktop. Editor rails are approximately 210px and 265px; the graph canvas takes the remaining width. Controls use explicit 13-14px typography; content headings and the Display Mode monthly payment use a larger hierarchy.

## Component and layout rules

- Keep the canvas pure white and the side rails cool gray; do not warm the palette or add gradients, glows or tinted overlays.
- Use thin neutral borders, restrained 8-10px corners, subtle shadows only for graph nodes, and no decorative badges.
- Graph nodes show their name, typed ports and a compact live preview. Use one selected node with a cobalt outline.
- Display Mode is a normal document: assumption inputs, a large monthly payment, open inline secondary metrics, a wide balance chart, an amortisation table and a short explanation. Do not put each output in a repeated card grid.
- Mobile keeps the same content order and permits normal vertical scrolling. Input fields pair into two columns where legible; chart and table adapt to the viewport.
- The selected mode, graph connections, input focus and active values use the cobalt accent. Meaningful labels accompany icons and controls.

The concept art contains a few generated numerical inaccuracies in the graph previews. The implementation always calculates its visible values from the tested mortgage runtime; the graph previews are visual references only.
