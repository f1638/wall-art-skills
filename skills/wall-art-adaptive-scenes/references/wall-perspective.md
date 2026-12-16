# 倾斜图按实际墙面校准

Use for scene 08 in either viewing direction. The artwork must look mounted parallel to the actual wall, with the same convergence, a credible physical size and a clearly readable 3 cm wrapped side. The white main retains its approved independent template.

## Measure the room before placing the artwork

1. Inspect the accepted background at full resolution. Normalize measurements to 2000×2000. Identify the mounting wall, not the adjacent return wall.
2. Record at least two different **physically horizontal lines along that wall**, spanning different heights: for example its ceiling joint/cornice, panel seam or baseboard. Record at least two demonstrably upright vertical features, preferably architectural; a rigid furniture upright may check vertical alignment/roll but cannot establish wall convergence. Label its actual identity rather than calling furniture architectural. Use long, visible segments. Do not invent lines from the planned artwork, a prompt, or an assumed vanishing point. Furniture edges may corroborate the wall only when their alignment is demonstrable; a cabinet's diagonal depth edge is not the wall's horizontal direction. Do not add doors/windows merely to obtain a second vertical.
3. Check whether those wall features agree. More than two horizontal lines help detect generated-room inconsistencies. If they contradict each other, fix the background first. If the wall supplies too little evidence, obtain a clearer background; do not hide uncertainty with a plausible-looking trapezoid.
4. Record an actual wall-parallel scale reference and its plausible physical width, checking its distance from the mounting wall as described in physical-scale.md. The camera fit uses the projective anchor center; final artwork placement separately uses the full furniture's visual center. Use `centerOnFurniture` to translate along the calibrated wall without changing its vanishing point. Keep camera angle and furniture dimensions explicitly estimated unless known. A single horizontal vanishing point does **not** uniquely recover the camera's real yaw or focal length. Support the angle estimate with visible side planes, orthogonal architectural evidence or known camera information; never inherit +/-25 degrees from another job.
5. Fit all camera parameters together. Record the horizontal optical center separately as `principal_x`. For an uncropped centered square source, x=1000 is an explicit assumption. If the room was cropped or reframed, transform that point along with the image. The projected furniture center `cx` determines placement. Using it as the optical center can make a side view look horizontally stretched. The wall and the face edges share `(principal_x + ppi * distance / tan(yaw), horizon)` in the level-camera model. Positive yaw shows the left side in the supported geometry.
6. An inverse check that uses the same camera only confirms its 2:1 geometry. Read the physical size from `SIZES` in `scripts/core.cjs`, including 60×30 for `58x28in`. Recompute `centerOnFurniture` when changing size. Check the amount of foreshortening independently against visible return walls, cabinet sides, or other depth evidence. Mark observed depth edges on the guide if reliable. Use multiple agreeing references where available. If the scene fails the visual comparison, revisit the camera or generate a more coherent room. Keep the scene-specific angle as an estimate when the background lacks enough reliable evidence for a full camera solve. Evaluate artwork features as well as frame edges.

## Calibration helper

Save `measurements.json` in the job folder with these fields:

| Field | Content |
|---|---|
| `background` | Accepted square background path, relative to the measurements file or absolute |
| `cy` | Chosen practical product center height in normalized pixels |
| `yaw_estimate` | Supported scene-specific signed angle, nonzero and within the renderer's absolute 35-degree limit; no default |
| `principal_x` | Horizontal optical center in normalized pixels and its basis recorded in `angle_basis`. Use 1000 for an uncropped centered square when actual camera data is unavailable. Older jobs without this field retain legacy geometry until explicitly recalibrated. |
| `anchor` | `left_x`, `right_x`, `width_in`, and `reference` describing the actual wall-parallel span and scale assumption |
| `wall_perspective.horizontal_lines` | At least two objects with `label` and `points: [[x1,y1],[x2,y2]]`, measured from the actual mounting wall |
| `wall_perspective.vertical_lines` | At least two labeled, genuinely upright features; architecture preferred, rigid furniture allowed for vertical/roll checking only |
| `wall_perspective.angle_basis` | Evidence for the angle estimate and its uncertainty |
| `wall_perspective.depth_lines` | Optional labeled, measured depth edges for the review overlay. Only include lines known to be perpendicular to the mounting wall. |

```powershell
& '<NODE>' '<SKILL>/scripts/wall-perspective.cjs' --measure '<WORK>/measurements.json' --output '<WORK>/calibration.json'
```

The helper fits the wall vanishing point, uses its y-coordinate as the horizon, solves the projected anchor center/distance/ppi, and binds the evidence to the background's SHA256. Merge its `camera`, `furniture` and `wall_perspective` into scene 08, then run the compositor's scene validation. The helper is a numerical calibration aid, not automatic image understanding or proof of real-world dimensions.

The compositor requires this evidence. It checks measured wall lines and face edges against the same convergence with a 0.5-degree angular tolerance, validates verticals and visible-side direction, and rejects an edited background with stale measurements. This tolerance is a consistency check, not an accuracy claim. The supported camera envelope also limits ppi/distance and requires the artwork above eye level. Do not clamp observations or move the measured horizon to pass; choose a supported room/placement or extend and validate the projection model.

## Depth and visible boundaries

- Keep `depth_cm=3`. Derive the side from the corrected view and local pixel scale; do not increase depth, rotate only the product, stretch its face or add a border.
- At 2000px output, the visible oblique side must be at least **8 pixels wide** at both ends. This is a minimum display-quality gate, not the definition of 3 cm. Aim for clearly readable depth at normal listing-preview size as well. If too narrow, design a closer view or a genuinely more oblique background, maintaining realistic furniture scale and the wall match.
- Keep front-to-side content continuous, the front fold edge identifiable, the rear silhouette clean and the bottom joint closed. Use natural side-plane shading and antialiasing; no doubled edges, white seams, dark strokes, invented frame or excessive blur. Do not sharpen the artwork into halos to make an edge appear crisp.
- Side brightness follows its actual light exposure. A lit side may be lighter than an unlit side; do not always blacken it. Product shadows remain behind the product, while incident light continues across its face and wrap.
- Review both a guide overlay extending the artwork and architectural edges, and the clean final composition. Inspect 100% crops of the visible side, both corners and bottom seam, then a normal-size preview. A computed side width alone does not prove visible depth or a natural wall match.
