# Real size, furniture and everyday use

Read before generating rooms and again before accepting final composites. A 2:1 ratio alone cannot establish real-world scale.

## Plan the room at human scale

- Keep actual product dimensions fixed. White defaults to large. Plan a natural mix of large (60×30 inches, sold as 58×28) and medium (46×23 inches) for 02–08, preserving 3 cm depth. Follow [room sizing](compositing.md#select-one-size-per-room). Hold the same camera calibration while testing both. Document which objects constrain the choice.
- Choose plausible physical dimensions for the main furniture and important props before generation. Include those relationships in the prompt. A desk monitor must be normal desktop scale, with a supported stand, a usable keyboard/mouse position and a chair facing it. Do not accept a toy monitor, giant chair, unusably tall desk or miniature bed to make the painting appear larger.
- A monitor's advertised inches describe its diagonal, not width. For a 16:9 screen, width = diagonal × 16 / sqrt(16²+9²); inspect bezel/stand separately. A 24–27 inch desktop monitor is a useful ordinary-office reference, not a compulsory object or size for every room.
- Judge background objects against each other before inserting artwork: desk versus chair/monitor, bed versus pillows/nightstands, dining table versus chairs, shelves versus books/records, piano versus keyboard/bench. Correct an implausible generated object with a targeted edit or regenerate that room. Resizing the artwork cannot repair an implausible room.

## Calibrate to the mounting wall

Record in `physical-scale-review.json` the reference object, measured image span, assumed real dimension/range, depth relationship, secondary check and conclusion. These are design estimates for generated rooms, not surveyed dimensions or a reconstruction with guaranteed centimetre accuracy.

- Prefer a headboard, rear console, wall feature or other reference on/near the mounting wall. A bed's footboard, foreground dining table or chair is closer to the camera and cannot directly supply wall pixels per inch. Use a same-depth reference or explicitly account for the depth difference. Do not silently reuse a universal furniture width across room types.
- Cross-check against an independent visible feature. A desk width estimate should agree with plausible desk height and screen/chair dimensions; a piano width should agree with the keyboard and bench. When two checks contradict, investigate the room or calibration instead of inventing a convenient object size.
- Make that cross-check numerical, not just “looks plausible.” Where visible, measure crown-to-baseboard height on the mounting wall and divide by the proposed wall pixels/inch. Record the implied room height, excluding trim consistently. An ordinary full-height room becoming about 1.4 m tall reveals a bad scale even if its furniture-width estimate and product ratio pass. Do not treat every room as exactly 8 ft; choose and record a plausible scene-specific height range, and reject contradictions with desks, seat heights or doors.
- Foreground furniture is not a wall ruler. A sofa front, games table or desk front can appear much larger because it is nearer the camera. Do not invent an arbitrary depth multiplier to make it fit. Prefer a wall measurement; otherwise establish an independently justified depth relationship. For oblique scenes, changing wall pixels/inch also requires recalibrating camera distance so the measured vanishing point stays fixed, followed by visual recentering and a 3 cm side check.
- Prevent exaggeration in either direction. The 60-inch product is about 1.52 m wide. The two smaller products use their own actual dimensions. Regenerate a room if the size cannot be defended using real-life furniture references.
- For frontal views, product width in pixels is wall pixels/inch × actual width in inches. For oblique views, preserve the measured wall vanishing point and calibrated camera; physical scale, camera distance and placement must be updated together. Screen bounding-box ratio alone is not a physical-size measurement.
- The wall calibration helper accepts optional `wall_height_reference: {points: [[x,yTop],[x,yBottom]], height_in, reference}`. Measure endpoints at its fitted camera center x in the normalized2000px background. The height is an explicitly documented estimate or known design dimension; it overrides scale inferred from foreground furniture while preserving wall convergence. Save this input so a future rerun does not restore the old oversized camera.
- Center the painting over the full dominant furniture where appropriate, then check hanging height, furniture-top clearance, lamps/plants/monitor clearance and sightlines. A roughly 15–30 cm furniture gap can be a starting composition check, not an absolute rule. A tall headboard, equipment, fireplace or particular room use may justify different spacing; record the visible reason. Do not move every painting to the same image y-coordinate.
- For 09 use a frontal long-lens room with the sofa directly against the wall. Use the visible span between outer arm edges for the 84-inch comparison. Check the back, apparent seat height, and a second object such as a table to rule out excessive perspective or implausible scale. Use one common image scale for all three rows. A clearly foreshortened sofa or large foreground discrepancy warrants a new room.

## Reference dimensions are examples, not universal defaults

For a comparable full-size upright piano, [Yamaha U-series specifications](https://usa.yamaha.com/musical-instruments/pianos/products/upright-pianos/u-series/specs.html) list widths around 152–153 cm. This can inform an estimate; it does not identify an AI piano as a Yamaha or justify using that width for any other furniture. Look up primary specifications when an unfamiliar object would materially change calibration.

## Acceptance

For the comparison image, adjust the shared room crop to keep the labels legible. Recheck all three mockups together. Never resize the paintings independently of the measured sofa.

Inspect the empty room and final composite at normal viewing size, then relevant details at 100%. Reject implausible relative object sizes even if geometry checks pass. Recheck product scale, placement, incident-light coverage, foreground masks and 3 cm wrap after changing any reference, camera or background. Final notes distinguish measured pixel geometry, assumed physical dimensions and visual plausibility; never call an estimate an exact measurement.
