# 场景选择、灯光、阳光与图层细节

Use for every generated room, 02–09. Design from the original's subject, palette, mood and a believable space. **Doors, windows and light fixtures are all optional.** Do not reuse a door/window checklist or require visible openings in every photograph. A doorless or windowless composition can use credible off-camera daylight, reflected light or appropriate fixtures. Describe off-camera sources as inferred from visible lighting, not as observed fixtures.

Optional works both ways: do not prohibit doors/windows, or automatically favor their absence. Freely choose visible openings and fixtures, or off-camera illumination, from the original, room function, composition and physical lighting. This applies equally to the size-chart background. A specific scene's uninterrupted-wall choice is not a universal prompt restriction.

## Decide what is actually present

Inspect source location, direction, softness, intensity and color; distinguish a lamp that is on from one that is off. Match the wall, furniture and product to that evidence. Multiple active sources may soften or partly cancel cast shadows. Do not add a sunbeam, rim light or visible shaft merely because it looks decorative. An electric lamp alone does not justify a window-grid sun patch.

For 02–08 and the 09 comparison room, add `lighting_plan` to the job entry.

```json
{
  "sources":["Soft daylight from the visible left window; table lamp is off."],
  "surface_effects":["A soft window-light gradient crosses the face and the left wrap."],
  "foreground_overlap":false,
  "observation":"The clear wall is brighter on the upper left and gradually darker to the right, so an aligned transparent illumination layer is needed."
}
```

Use the scene's actual evidence, not these sample words. `surface_effects: []` is correct when no additional incident pattern/gradient needs reconstruction beyond basic directional shading; explain that in `observation`. A nonempty list requires `surface_overlay`. An actual peripheral object overlap requires `foreground_overlap: true` and a separate `foreground`. The compositor checks this agreement so declared effects cannot silently be omitted. These records supplement visual review; they cannot detect a fabricated lighting description.

## Separate the effects and their depth order

| Effect | Placement and appearance |
|---|---|
| Product's shadow on the wall | Behind all product planes. Compatible with source direction, 3 cm depth and wall proximity; tight contact near attachment, softer cast shadow farther away. A naturally faint or hidden shadow is valid; never a four-sided outline. |
| Direct sunlight on the product | Above printed face and wrap, clipped to their silhouette. Continue the observed beam/patch direction and edge softness; preserve ink detail without blown-out white rectangles. Account for the product projecting 3 cm from the wall rather than blindly pasting wall pixels. |
| Window-frame, leaf or fixture shadow falling on the product | Above face/wrap and below any foreground object. Match real occluder position, pattern scale, softness and continuity. Do not add it when the source/occluder relationship cannot cause it. |
| Lamp illumination / wall wash | Subtle, source-colored intensity falloff consistent with an active fixture. Continue onto the canvas only where the light reaches it; no isolated glowing product or unexplained bright edge. |
| Soft ambient/reflected light | Modest integration that retains the source artwork's colors and dark detail. Avoid double darkening where basic shading and the overlay overlap. Strong specular glare is inappropriate for this smooth matte print. |
| Pendant, foliage or other foreground object | Precise cutout at the top of the stack, including opaque interiors and antialiased edges. Small peripheral overlap is optional; keep the subject and product shape clear. Its shadow on the product belongs in the incident-light layer below it. |

Working order: **background → rear product shadow → smooth print/continuous wrap → incident light and sun/object shadows → foreground**. During construction, keep sunlight, fixture light and object shadows independently editable when they need different opacity or masks; flatten those incident effects into the aligned transparent `surface_overlay` consumed by the renderer. Do not merge them underneath the artwork. Production still delivers JPG only; this does not add a PSD requirement.

## Detail review

- Set `buildSceneLayers.pattern` explicitly after inspecting the wall. Never decide it from an optional free-text `effect` field: an absent field previously classified an entire sunlit set as diffuse, capped light at 8% and blurred away leaf/window detail. Record the classification and chosen gains/limits/blur in the job. Pattern defaults are only starting points; compare each actual crossing and preserve the source artwork's detail.
- A before/after difference somewhere inside the print is insufficient. Trace at least one actual sun/leaf/window feature from exposed wall into the product and inspect the same feature with layers disabled/enabled at ordinary viewing size. Check position, soft/hard edge, direction and relative strength on the differently colored print. Do not add a pattern where the wall is uniformly lit, and do not declare all rooms passed from a file count, alpha maximum or a single example.
- Compare incident layers enabled/disabled and inspect the actual product intersection. Sunlight, lamp wash and projected leaf/window shadows must survive above the print at appropriate intensity, direction and softness; a layer existing on disk is insufficient.
- Inspect bottom/side shadow strips outside the product. Record scene-specific `shadow_profile` values for contact strength, cast strength, softness and offset, plus the observed reason. Missing necessary contact/cast shading fails, as does an unexplained black outline. Diffuse or bilateral illumination can validly give a very subtle cue.
- Re-measure foreground overlaps after final placement/recentering. Tiny leaf tips count. Restore real foliage above the artwork; a dark green patch on the print is not a cutout. Exclude foreground color from illumination estimation.
- Lamps and plants follow room function, real use, available light, access, maintenance and visual fit. A task lamp can suit night reading while a daylight display needs none. Vary species, number and positions when justified; do not repeat one fern, vase or pendant in every room. Neither plants nor lamps are compulsory.

- Preserve realistic architectural joints, furniture supports, object contact shadows and usable circulation where applicable. An empty wall does not need a decorative door to appear realistic.
- Recheck illumination after placement: adding the painting must not erase an existing light pattern, leave a bright gap at the edge, double a wall shadow, or cast a foreground object's shadow in the wrong depth layer.
- Keep sunlight/reflection color changes modest so the listing still represents the input art. Keep the surface matte and smooth. Preserve all of the source artwork’s own texture.
- At 100%, check wrap corners, folds and rear silhouette for gaps, white fringes, dark outlines, doubled edges and blur. At normal preview size, the oblique thickness must remain apparent and all subjects readable.
- Use one measured light and shadow plan for all three 09 rows. Render the product, wrap and contact/cast shadows for each size in the same square room. A crossing light effect needs a shared full-room overlay clipped separately to each face. Apply the common panel crop after compositing and draw labels last. Keep trees, lamp shades and contrasting patterns clear of the arrows.
- If the room's observed illumination or foreground cannot be reconstructed faithfully, repair that background or choose a clearer composition. Do not claim missing light/shadow layers were applied merely because the background itself contains them.
