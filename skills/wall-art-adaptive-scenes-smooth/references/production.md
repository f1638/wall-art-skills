# Batch numbering and storage

For a single image or batch, use existing user authorization and inputs. Ask for missing source paths or actual numbering, not routine rendering permission. Example numbers in documentation never start a production run.

Natural-sort the original filenames with a numeric collator (1, 2, 10), not a lexical order. Preserve original files and stable numbering even if one image fails. Inspect all source files before assigning a batch; avoid silent skipping of unreadable, rotated or transparent inputs.

Use the supplied date prefix. Base `261201-3000` means first original `261201-3001CVS1I`. An explicit first full SKU `261201-3001CVS1I` means that exact first number. The suffix ends in uppercase I. Use that base SKU only; do not append size suffixes or create size subfolders.

Default layout:

```text
F:/效果图/261201/261201-3000/Dynamic_smooth/
  261201-3001CVS1I/
    01_white.jpg
    02_<scene>.jpg
    ...
    08_<scene>.jpg
    09_size_chart.jpg
  261201-3002CVS1I/
    ...
  编号对应表.csv
```

The `Dynamic_smooth` subfolder keeps the smooth version separate from other finishes and fixed templates. If F is unavailable, ask for a destination instead of silently choosing another drive. Existing product folders are protected; never overwrite another template's output.

Keep generated backgrounds, source analysis, prompts, rejected versions, job specs, render state and visual checks outside product folders, for example under a workspace `work/dynamic-scenes-smooth/<batch>/<sku>/`. Keep each original's work separate. Each product SKU folder contains exactly nine JPGs, without subfolders. Reuse that original's eight accepted backgrounds when recovering a job; do not regenerate them on every resume.

Process jobs sequentially unless the environment can safely support parallel independent jobs. Never share work/state/output paths. Update the numbering CSV with source filename, source hash, SKU, job path, status and output after each original. Encode CSV cells safely; quote values and neutralize formula-like filename prefixes. Do not renumber when a job is retried.

At least eight background generations are needed for each original before retries; 50 originals imply at least 400 backgrounds and **450 final JPGs**. This is an arithmetic planning figure, not a measured duration or quota guarantee. Explain it when the user requests large batches. Continue already-authorized work with progress/resume; ask only if a real service limit, missing dependency or unresolved choice blocks it.

For older three-size jobs, preserve the existing outputs and state. Create a new single-set job/output when converting them; reuse the original's accepted backgrounds. The changed renderer must not resume into an old size-folder layout or delete old files to make verification pass.

If interrupted, resume the existing accepted backgrounds and exact job. If the image tool is unavailable, stop that generation step and explain the missing capability. Do not replace it with existing rooms, mock images or an API mode the user has not chosen.
