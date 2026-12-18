# Involute Spline & Gear DXF Generator

A single-page browser tool that turns data-sheet parameters into a DXF profile you
can import straight into CAD.

Everything runs in the browser. There is no build step, no dependency to install,
and the page makes **no network requests of any kind** — open `index.html` from
disk and it works exactly as it does when hosted, offline included. Its fonts
(Barlow, Barlow Condensed, Share Tech Mono — SIL Open Font License 1.1) are
embedded in the page; their copyright notices and the licence text are in
`index.html`, in the `embedded-fonts` style block.

## What it produces

- **Involute splines**, internal and external — ANSI B92.1 / ISO 4156 / DIN 5480
- **Spur and helical gears**, external, normal module system (DIN 3960 transverse derivation)
- **Soft stage (pre heat treat)** — a roughing profile at a stock allowance added to the
  base tangent and root ∅, which is exactly an allowance/2-per-flank normal offset; the
  root ∅ and (when it is ground after HT) the tip ∅ can each take their own allowance,
  and the soft table and soft gauges follow
- **Coating stages** — enter a per-surface coating thickness band and get the
  pre-coating size to machine and the post-coating finished size, with the
  tolerance consequences worked out
- **GO / NO-GO gauges** — the mating profile at the max-material effective and least-material actual limits, with the effective pair carried through the soft, coating and HT stages; the gauge
  tooth tip break is set per job (default R0.2, 0 = sharp); every gauge has an Inspect file too.
  Since v41 a hardened gauge's own route is covered: enter the gauge rough-grind stock in section 06
  and every gauge table adds the size to rough-grind the gauge to before HT (pins, W for a plug,
  root ∅; tip ∅ reference only) — blank keeps the table exactly as before
- **Tables** — rough vs finish, finished data, gear data, machine setup and coating,
  each exportable as `.csv` for CAD table import
- **History** — every part you generate is logged locally with the complete input
  set, so any past profile can be reloaded and reproduced exactly

## The DXF panel

Every profile DXF comes from one panel, read top to bottom: **1 · Stage** (drawing,
soft, and pre/post-coat or pre/post-HT when sections 07/08 are on), **2 · Part limit — or the gauge**
(MIN · MID · MAX, each labelled MMC or LMC for the part type; or the GO / NO-GO gauge for
that stage), **3 · File** (Profile to
cut or model, or Inspect — the same profile with two pins, a measuring line whose length
is the pin value, the ∅ arcs and labels, to check in CAD — for plain and missing-gap
splines; a missing-gap z(Z) part is measured in two of its z cut spaces, so its file gives
the z-fold value, and the drawing's Z-tooth pin value is reference only; not for gears or
missing-tooth parts). The file name it will write is
shown before Download is pressed, with a warning if it is long enough to trouble Creo's
sketch import. Tables stay in their stage groups below the panel.

Since v39 the GO and NO-GO gauges are chosen in step 2 too. Their Profile file is the
gauge DXF exactly as before; their Inspect file draws the gauge with the part's check pins
seated on its own flanks, the line whose length is the gauge's over / between pins value,
and its major / form / minor ∅ named for what each one clears on the part — not for gears,
nor yet for z(Z) missing-gap / missing-tooth gauges. Any Inspect file warns when its pin
bottoms on the root before it reaches the flanks (a larger pin is needed there).

## Tooth patterns

Beyond a normal full-tooth spline it will build alternate-tooth forms (DIN `z(Z)`,
both missing-gap and missing-tooth), and single missing gap or missing tooth at a
chosen angular position — the position snaps to the nearest valid feature and
reports the snapped angle and index back.

## Running it

The simplest way is to open `index.html` in a browser. Nothing else is required.

To serve it instead:

```bash
npm start
```

That runs a dependency-free static server on `PORT` (default 3000). On Railway,
Render, Fly or similar, point the platform at this repo — it will detect Node,
run `npm start`, and inject `PORT` itself. No configuration needed. The server
gzips the page and sends an ETag, so a browser that already holds the current
version is answered with a bodiless 304; it still asks on every open, so a new
deploy shows at once.

## Units

There is a single mm/inch master switch. Fields, readouts, tables and the report
all follow it; internally everything is metric, so the geometry is identical
either way. Flipping the switch converts the values you have typed in place.

Every numeric field is also a calculator — type `3*2` or `45.5/2+0.25`, press
Enter or leave the field, and it becomes the result.

## Accuracy notes

- Geometry is always cut at the **MID** of whatever tolerance band you enter.
- Tip and root ∅ can be entered as an exact value, an ISO 286 nominal + letter +
  grade, or as any two of min/mid/max with the third computed.
- The involute engine is shared by every output. The soft stage, the coating
  stages and the gauges are all the same engine with shifted inputs rather than
  separate maths, so they cannot drift apart from the finished profile.
- The version badge in the header identifies the build. Quote it when reporting
  anything unexpected.

## Verifying a change

The profile is deterministic: identical inputs always produce an identical DXF
string. The practical regression test is to record the length and a hash of the
generated DXF for a spread of configurations before a change and compare after —
anything unintended shows up immediately as a differing hash.
