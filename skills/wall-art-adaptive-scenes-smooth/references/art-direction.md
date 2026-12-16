# 按原图设计场景

Use when analyzing an artwork and writing room-generation prompts. Plan seven distinct, believable scenes plus an independent eighth background for the chart. Scene functions are chosen freely from the artwork, not from a fixed list of rooms.

Record analysis in the job folder, with English descriptive values:

```json
{"subject":"visible subject only","theme":"descriptive theme","style":"visible painting/photographic style","palette":["main color","secondary color"],"mood":"visual mood","focal_points":["important content"],"crop_sensitive_edges":["content near an edge"]}
```

These are descriptive tags, not a claim to use Amazon's current allowed listing values. If the user requests listing attributes, use their current category schema or supplied Valid Values separately. Do not invent approval or infringement classifications.

For every background, decide its function, interior style, wall/furniture palette, materials, dominant furniture or architectural anchor, viewing direction and credible light sources. Record `scene_role` and `anchor_type` in English. They are free descriptive fields, not a closed taxonomy. A music room, boutique, workroom, corridor, cafe or other plausible setting is allowed when it suits the artwork. Do not force a bathroom, nursery or hotel into an artwork that does not suit it. Doors, windows and fixtures are optional in **every scene**, not just 09. Use visible or sensibly inferred off-camera light; do not put a window in every composition to satisfy a lighting checklist. Refer to `lighting-details.md` for incident sunlight, fixture illumination and layer planning.

Across 02–08, use different functions and dominant anchors. At most one of these seven may be sofa-led, including lounge sofas, loveseats and settees. The dedicated comparison sofa in 09 is independent. Compare actual furnishing silhouettes, architecture, mood and layout. Keep dark art readable and echo its palette sparingly.

Example directions, not a mandatory style map:

- Pale green botanical/watercolor: light oak, textured neutral walls, restrained foliage and airy daylight.
- Dramatic seascape: warm off-white walls, natural wood, subdued blue accents; enough light to read dark ink.
- Ornate mechanical animal painting: a curated study or warm contemporary interior with modest brass/wood accents; avoid filling the room with copied gears and animals.

## Background prompt pattern

Write a separate prompt for each room. Use the original only as a palette/mood reference if supplied. A typical prompt states:

```text
Photorealistic interior product photography, square composition.
Create [specific room, architecture, furniture and restrained decor] for a wide gallery-wrapped wall artwork with [brief palette and mood].
Leave a large clean uninterrupted wall above [furniture] at a practical hanging height. There is NO artwork, canvas, frame, poster, text or artificial product shadow on that wall.
Camera: [frontal with parallel verticals / restrained side view with consistent wall perspective].
Lighting: [actual active sources or plausible off-camera source, direction, softness and color; no mandatory visible window]; believable shadows on furniture and floor.
Keep [furniture or architectural bay] readable as the scale reference and wall placement centered over it. Buildings, object supports, door openings and circulation must be physically plausible. Prefer a clear product wall. A deliberately planned small foreground overlap is allowed only if it has a credible depth relationship and can be isolated accurately for compositing. Natural materials and lived-in detail, uncluttered composition. No people, logos, watermarks or interface elements.
```

Prompts do not guarantee pixel coordinates or realistic construction. Inspect the result using the real-world checks in `quality.md` before compositing. Reject a railing with no open edge/stairwell, blocked doorway, floating furniture, unusable chair arrangement, contradictory perspective or unexplained shadow. Do not conceal the defect under a product. Record the concrete problem and correction in the existing job notes.

Plan light and foreground layers when needed: window light, leaf shadows or fixture shadows crossing the intended product area must continue onto the canvas. A pendant lamp, a few leaves or another suitable foreground object may obscure a small peripheral part of the painting, with believable suspension/support and depth. Never obscure its focal subject, key text or enough perimeter to confuse its shape; do not add occlusion to every scene. Keep 01 unobstructed and all chart labels clear. If an accurate cutout and shadow cannot be made, choose a clear-wall composition instead.

For 08, request a real, legible side view in either direction, with consistent wall architecture and enough visible wall edges to calibrate it. Do not request the same numerical angle for every original. A prompt's angle is not the delivered photograph's angle. Use at least two physically horizontal features along the mounting wall at different heights (such as cornice and baseboard), plus two demonstrably upright vertical features. Prefer architectural verticals; a rigid furniture upright may support the vertical/roll check only, never define the wall's horizontal convergence. Furniture may provide scale when its rear edge is demonstrably parallel to that wall, but a rotated table, slanted cabinet top or bounding box cannot define the wall plane. Apply `wall-perspective.md` after inspection. No in-plane rotation, mirrored stock trapezoid or hand-chosen horizon to make the product fit.

## Independent 09 comparison room

Create one fresh, straight-on square photograph tailored to the artwork. Style it like a home interior, with an unobstructed pale wall over a full 84-inch three-seat sofa. A front-facing sofa close to the wall and a long-lens view minimize perspective bias. Keep the back level, both outer arms and feet fully visible, a quiet floor beneath them, and room for dimensions above and to the right of the largest painting. Keep the main wall free of art, text, frames, and foreground overlaps. Doors, lighting fixtures, side furniture, windows and plants are optional and scene-specific.

A useful starting composition is a distant camera, sofa spanning roughly 42–48% of the square, back at about 55% of image height, feet around 72%, clean wall above. Avoid a close sofa filling the frame. Review the actual pixels. Measure the sofa and select one 2:1 room crop framing the whole sofa, wall, and arrow clearance. If the composition cannot accommodate all three sizes, change the room or its shared crop.

The compositor uses this identical photograph three times in a single square JPG. The left column lists the sizes in inches. The right column shows the complete print at each physical size, horizontally centered with a common bottom edge and calibrated shadows. See [compositing.md](compositing.md) for the measured job fields. Keep 09 independent of the other rooms and vary its decor across originals.

Keep the 09 title centered, with warm white paper, charcoal size numerals and fine tan rules. Use the three centered tier names SMALL, MEDIUM and LARGE above the inch dimensions. Keep the type and panel colors neutral across original artworks. Do not apply green to the typography, dividers or panel. The room and print retain their own colors.
