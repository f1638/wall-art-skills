# Job specification and compositor

Read after generating and inspecting all eight backgrounds (seven scenes plus independent chart). Node and Sharp are resolved using the Codex workspace dependency loader; set `CODEX_NODE_MODULES` to the returned packages directory. Local `node_modules` carries the PSD parser. White master and rendering helpers are bundled; no NO1/NO2/ABC skill is required at runtime.

Create a work directory outside the skill and outside product SKU folders. Put `job.json`, generated rooms, original analysis, prompts and a visual-check record there. Relative paths in the job resolve from its directory. The original may remain elsewhere via an absolute path.

The job fields are:

```json
{
  "sku":"261201-3001CVS1I",
  "artwork":"D:/Originals/01.png",
  "material":"canvas",
  "finish":"smooth-matte",
  "depth_cm":3,
  "display_size":"58x28in",
  "scenes":[
    {
      "id":"02_living",
      "display_size":"auto",
      "background":"rooms/02.png",
      "scene_role":"living_room",
      "anchor_type":"sofa",
      "light":"upper-left",
      "shadow_strength":1,
      "lighting_plan":{"sources":["Soft diffuse daylight inferred from left-side illumination."],"surface_effects":[],"foreground_overlap":false,"observation":"The product wall is softly and evenly lit with no crossing beam or object shadow; basic directional shading is sufficient."},
      "camera":{"cx":1000,"cy":580,"ppi":17,"yaw":0,"distance":140,"horizon":1400},
      "safe_wall":[250,200,1750,980],
      "keep_clear":[{"label":"ceramic lamp","bounds":[370,790,525,1065],"gap_in":3}],
      "furniture":{"anchor_x":1000,"visual_center_x":1000,"width_in_assumed":84}
    }
  ],
  "chart":{
    "background":"rooms/09.png","view":"frontal","scene_role":"winter_sofa_comparison","anchor_type":"sofa",
    "sofa_width_in":84,"sofa_bounds":[580,1087,1434,1424],"panel_crop":[111,610,1792,896],
    "gap_in":6,"safe_wall":[380,510,1432,1075],"distance":195,"horizon":1160,
    "light":"upper-left",
    "lighting_plan":{"sources":["Soft daylight from the window on the left."],"surface_effects":[],"foreground_overlap":false,"observation":"The wall over the sofa is evenly lit. All three sizes clear the nearby plant."},
    "shadow_profile":{"contact_strength":1.05,"cast_strength":1.03,"softness":1.1,"offset_scale":1.03,"observation":"Diffuse left daylight with a soft shadow to the right and below."}
  }
}
```

The example contains one of the seven required scene entries. Supply 02 through 08 in order, including measured [wall perspective](wall-perspective.md) for 08. Keep the seven anchors and functions distinct, counting all sofa variants as one. Use a separate 09 sofa room with its own role and image hash. Inspect the actual room before deciding any coordinates.

## 09 size comparison

Use the same normalized 2000×2000 coordinates as the other rooms. Provide `sofa_bounds` as [outer left, back top, outer right, foot bottom] and `panel_crop` as [left, top, width, height] in whole pixels. Measure the projected sofa span in a close-to-orthographic view. The room crop alone is 2:1. It must include the full sofa, a strip of floor and the tallest artwork with space for labels. The rendered 1196×598 panels share a single crop. Aim for 520–800 px of sofa at that output scale. Leave at least 48 px under the feet, 62 px above the largest canvas and 78 px of clear wall to its right. Keep the six dimension captions readable. The largest row determines the safe wall and surface-overlay extent.

Set `gap_in` to the common physical clearance from sofa back to the three canvases. Specify `horizon` below their common baseline and `distance` using the observed camera. `scripts/size-guide.cjs` derives center and scale from the measured sofa. Use an aligned `surface_overlay` when the room needs one. Keep the comparison free of foreground overlaps. The renderer applies the normal scene pipeline to three complete copies of the artwork. It adds the room annotations and header programmatically in one JPG. No separate row images enter the SKU folder.

## Select one size per room

The top-level `display_size` controls only 01. Each scene 02–08 defaults independently to `"display_size":"auto"` even if that field is omitted. The renderer compares the physical large and medium at the same measured scale. The room index never determines the choice. A specific scene can set a supported key for a reviewed override or a user-requested size. To honor an explicit uniform run, set that key on each requested scene. An explicit key still must clear measured obstacles. The chart always uses all three sizes.

1. Measure `safe_wall` on the empty 2000 px room from the actual architectural edges. Do not derive the rectangle from the desired canvas. Describe nearby objects in `keep_clear` with a label and a tight [left, top, right, bottom] box per object. Include the tips of foliage, handles, bows, projecting trim and curtains. Use [] after confirming a clear area. A deliberately isolated foreground crossing uses the separate foreground layer instead. The script reads measurements supplied by the operator. It cannot identify unmarked objects.
2. Run `node scripts/scene-sizing.cjs <WORK>/job.json` before making light or object layers. It reports both candidate fits and the selected front and rear corners. In code use `const p=planScene(scene)` from that module. Use `p.geometry.front` for the light pass, include all returns, and use `p.scene.camera` for the selected placement. The camera ruler is fixed. Visual centering is recalculated along the wall for each size, including 08.
3. The renderer tests the face and 3 cm returns against wall edges with a 12 px inset and protected boxes with a default 3-inch buffer in approximate wall pixels. Adjust each object's `gap_in` to its observed setting if needed. When both clear, it favors medium if the large print exceeds 85% of the estimated anchor width or has less than 3 inches of wall margin. These are composition preferences. Inspect actual negative space and cast shadows, especially with foreground furniture and oblique rooms. If neither clears, revisit the measured wall, hanging height or room. Do not drop an object box to force a fit.
4. Check the selected distribution on the nine-image preview. Plan a mix of spaces that support both sizes. Recheck centering, foreground, shadow and lighting after changes. `render-state.json` records the white selection and `scene_sizes`. Each scene in `ratio-calibration.json` records the actual dimensions, alternatives, conflicts and decision. Review guides use the same planner. Work files stay outside the SKU folder.

## Calibration

- Keys are `40x20in`, `46x23in` and `58x28in`. Read physical values from `SIZES` in `scripts/core.cjs`. The last key maps to physical 60×30 in every view. The equivalent input `60x30in` selects that same option. Catalog labels appear in 09 only. White placement adapts the original PSD masks in memory before projecting the full artwork. Never edit or rescale the original file.
- Backgrounds must be square and are uniformly resized to 2000×2000. All pixel coordinates below refer to this normalized canvas. Scale native coordinates by `2000/native_width`; never stretch a rectangular room image into a square.
- `safe_wall=[left,top,right,bottom]` is the clear wall region. It must include the whole selected display-size artwork, with room around corners, and clear furniture/architectural obstacles. Chart labels also need clearance.
- `cx,cy`: calibrated wall-plane reference center, not automatically 1000. Keep this camera reference tied to measured wall perspective and scale. Separately measure the dominant furniture's full visible bounds and record their center in `furniture.visual_center_x`. `centerOnFurniture(camera,size,targetX)` returns `placement_offset_x`, translating only the mounted rectangle along the calibrated wall until its projected center matches the furniture. Preserve the vanishing point and proportions. A correct projective midpoint alone does not prove visual centering.
- For 02–08 determine wall `ppi` using same-depth references and record the supporting dimension in `furniture.width_in_assumed`. Calibrate perspective and foreshortening for 08. The 09 room uses one sofa width divided by 84 for all three products.
- `yaw`: camera/wall horizontal viewing angle in degrees, not an arbitrary 2D image tilt. 02–07 require 0. For 08 use a nonzero scene-specific estimate within the supported absolute limit of 35 degrees; there is no stock 25-degree target or forced 10-degree minimum. Negative shows the right side; positive shows the left. Derive the sign from the actual wall's convergence, not from wording such as "left tilt". Angle/scale remain estimates unless camera information is known; record their basis.
- `distance`: camera distance in inches, normally about 100–200. Solve it together with `ppi` and the projected center from the measured wall vanishing point and wall-parallel scale reference using `scripts/wall-perspective.cjs`. The helper has no default yaw. Never choose an unrelated horizon or distort individual corners to make the picture look tilted. The compositor rejects missing/inconsistent measured wall evidence and evidence bound to a different background hash.
- `horizon`: camera eye-height line in pixels. For oblique views it is the measured horizontal wall vanishing point's y-coordinate, not a reusable 650/900/1400 value. This renderer supports views with the artwork above eye level, so horizon must be below the selected face bottom (`cy + height_inches/2*ppi`). If the observed room requires a top view, pitched/rolled camera or converging verticals, use a suitable different room or deliberately extend and validate the renderer. Do not move the measured horizon to evade this limitation.
- Depth model: frontal views retain the approved pinhole extrusion. Oblique faces retain their calibrated perspective, while the 3 cm side/bottom extrusion uses a local weak-perspective approximation. Visible side width in pixels is `projected_edge_height / height_inches * (3/2.54) * sin(abs(yaw))`. This avoids subtracting back-plane convergence a second time from the visible side band. Near/far sides use their own local scale. Do not implement stronger thickness by changing physical depth to 4–5 cm, stretching the original, or adding a dark border. Side shading ramps continuously from the face to a slightly darker rear edge; the bottom remains dependent on camera elevation.
- Use physical inches before camera projection. Only the dedicated comparison uses three sizes.
- Check every frontal face and restored oblique face at 2:1. The renderer stores geometry and display labels separately in `ratio-calibration.json`. The white template's apparent screen outline includes perspective.
- `light` is one of `upper-left`, `upper-right`, `diffuse`, `bilateral`, chosen from actual room light. It determines surface shading, cast direction and contact shadow. `shadow_strength` defaults to 1 and can be 0–1.5 when inspection warrants it. Bilateral mode suppresses lateral cast shadows; no mode adds a top halo.
- Optional `surface_overlay` is an aligned square transparent PNG for incident window light, leaf/fixture shadow or other visible light crossing the product. It composites above the printed face and wrap, automatically clipped to their visible silhouette, before foreground objects. Use transparent dark pixels for shadows and low-opacity light/tinted pixels for illumination, preserving source detail. Keep the overlay aligned to the actual room and product. Do not embed room pixels or fake fabric in it. Plain diffuse rooms need no extra layer.
- Optional `foreground` is an aligned square transparent PNG of foreground objects. It is composited last, above the product and surface overlay. A pendant or a few leaves may overlap a small peripheral area when suitable. A reliable cutout must restore the actual foreground silhouette without an opaque wall patch, white fringe or duplicated object. Any shadow it casts onto the product belongs in `surface_overlay`, below the object itself. If a credible mask/shadow cannot be made, regenerate/adjust to a clear-wall layout. Inspect the delivered product size; recheck overlap if its display size changes later.

Layer order from bottom to top: **background → product cast/contact shadow on wall → smooth printed wrap/face with basic directional shading → incident surface light and object-cast shadow clipped to product → foreground objects**. A light beam or leaf shadow crossing the original empty wall must be reconstructed above the inserted artwork; never leave it hidden underneath. For layered deliverables preserve these as separately named layers. Default production still flattens to JPG only; this rule does not add PSD output unless requested.

Every product scene also needs `lighting_plan`, recording sources, `surface_effects`, `foreground_overlap` and an evidence-based `observation`. Nonempty surface effects require an aligned `surface_overlay`; foreground overlap requires `foreground`. Empty effects are valid when supported by the observed room. See [lighting-details.md](lighting-details.md) for lamp states, sunlight, softness, masks and working-layer separation. This does not require a visible window/door/lamp or an extra overlay in every scene.

The smooth renderer sends the complete, untextured print to the face, returns and comparison rows. It skips the master PSD fabric layer and smooths only the side and bottom lighting masks before sampling the original artwork. It never applies a blur to the artwork. For oblique rooms the compositor blends a translucent neutral-gray gradient into the visible vertical wrapped plane above its printed artwork, preserving the plane's existing alpha edge. It also shades the projected underside, from a distinct fold to deeper shade at the rear. The width and coverage of the underside come from the camera and 3 cm depth. Wall contact/cast shadows are behind the canvas; incident room lighting and any foreground object remain above it. White main uses the approved photographic geometry and lighting layers. Original brushwork stays part of the input. Room projections use estimated camera and scale.

## Run

`scripts/scene-layers.cjs` estimates aligned incident light/shade from inspected clear wall and can create bounded green-foliage mattes from explicit regions. It is not a universal segmenter: lamps, red flowers, pale leaves or wood need suitable masks. Inspect the thresholds and light gains on the actual image. It saves independent incident shade/light, combined surface, and optional foreground PNGs.

Optional `shadow_profile` has `contact_strength`, `cast_strength`, `softness`, `offset_scale` (0–2 multipliers) and an observed explanation. These let a room with soft bilateral light differ from a strongly sunlit wall. They do not replace physical depth or authorize a heavy black border. Review actual contact and cast shading after rendering.

```powershell
$env:CODEX_NODE_MODULES = '<bundled packages>'
& '<NODE>' '<SKILL>/scripts/compose.cjs' --job '<WORK>/job.json' --output '<BATCH>/Dynamic_smooth/261201-3001CVS1I'
& '<NODE>' '<SKILL>/scripts/compose.cjs' --job '<WORK>/job.json' --output '<SAME_OUTPUT>' --verify
```

Use `--resume` for exactly the same job, source, backgrounds, renderer and output after an interrupted run. Completed files are verified; missing images regenerate. Modified outputs or changed job inputs are refused. To revise placement/light after review, use a new work folder and a new output folder, retaining the previous attempt. New jobs require the wall-perspective evidence; old jobs without it need fresh calibration in a new revision and cannot resume with this changed renderer. Existing delivered JPGs are not automatically modified. Do not run concurrent jobs sharing a work folder or SKU output.

Preflight before generating rooms:

```powershell
& '<NODE>' '<SKILL>/scripts/artwork-source.cjs' '<ORIGINAL>' '58x28in'
```

Use the actual selected size key. Preflight and the compositor require the source raster and face to have the same width-to-height ratio. They report compatible size keys when they disagree. The renderer uses the full source at a uniform scale and offers no crop override. For batch processing, record incompatible files and keep their assigned SKU while processing other compatible files. Other validation includes the mounting view, distinct room backgrounds, actual file count and placement data. Compare the final visual result to the original.

`render-state.json` lives alongside the job, not inside the product SKU folder. It records source/input/engine fingerprints, selected display geometry, smooth finish, the single-set layout and output hashes. Recreate a lost state only through explicit review, not by overwriting existing images. Older three-size output/state is not compatible with this layout: make a fresh work/output folder for a conversion, preserving the old files.
