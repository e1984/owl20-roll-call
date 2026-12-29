# Roll Call: art direction

Roll Call is a small panel inside Owlbear Rodeo, a virtual tabletop for D&D. It shows everyone's dice rolls as they happen. All the pictures below are in place. This is the brief they follow, for any replacements. **Every item is optional**: send any part of the list and the rest stays as it is.

"Roll Call" is a working name. Please don't draw it into any picture.

## The feel

- **Quiet until it matters.** The panel sits beside a battle map for hours. Numbers come first and decoration second.
- **Crafted, not corporate.** Think of a well-made game piece: solid shapes, a little character, no clip art.
- **Small on purpose.** Most of this is seen at 14 to 24 px. Bold silhouettes win and fine lines vanish.
- **Two moments may be loud:** a natural 20 and a natural 1.

Please avoid owls, the number 20 as a logo, and D&D's own dragon ampersand. Those belong to Owl20, Beyond20 and Wizards of the Coast.

## Checklist

| File | What it is | Seen at | Color |
| --- | --- | --- | --- |
| `toolbar` | Button in Owlbear's top bar | 24 × 24 px | White only |
| `logo` | Mark beside the panel's title, and the icon in Owlbear's extension list | 24 × 24 px | Full color |
| `crit` | Natural 20. Replaces the words "CRIT" and "NAT 20" | 14 × 14 px | One color |
| `fumble` | Natural 1. Replaces "NAT 1" | 14 × 14 px | One color |
| `kinds/…` | Ten icons, one per type of roll (below) | 16 × 16 px | One color |
| `empty` | Picture for "No rolls yet" | 112 px tall, up to 300 px wide | Full color |
| `header-dark` | Texture behind the title bar, dark theme | 344 × 37 px | Full color |
| `header-light` | The same for the light theme | 344 × 37 px | Full color |
| `thumbnail` | Picture for Owlbear's extension store | 1280 × 720 px | Full color |

**If time is short, start with** `toolbar`, `logo`, `crit` and `fumble`.

### The ten roll icons

The app tints them: attack, damage and death in the "bad" color, heal in "good", spell and feature in the accent, and the rest gray.

They sit at the start of each row. A mixed set looks unfinished, so these are best sent as all ten or none.

| File | Used for | Idea |
| --- | --- | --- |
| `kinds/attack` | Weapon attacks | Crossed blades, or one sword |
| `kinds/damage` | Damage rolled on its own | Impact burst, or a drop |
| `kinds/heal` | Healing | Heart, or a small cross |
| `kinds/check` | Skill and ability checks | A single die |
| `kinds/save` | Saving throws | Shield |
| `kinds/initiative` | Turn order | Lightning bolt, or a sprinting boot |
| `kinds/death` | Death saves | Skull |
| `kinds/spell` | Spells | Spark, or an open hand with a flame |
| `kinds/feature` | Class and race features | Star, or a scroll |
| `kinds/custom` | Any other roll | Two dice |

## File specs

| | One-color icons | Full-color pictures |
| --- | --- | --- |
| Format | SVG is best. PNG also works | SVG, PNG or WebP |
| Artboard | Square, 24 × 24 units for SVG or 256 × 256 px for PNG | See below |
| Background | Transparent | Transparent, except the headers and thumbnail |
| Margin | About 2 units on each side | None needed |
| File size | Under 10 KB | Under 200 KB. Thumbnail under 1 MB |

`toolbar` and `logo` must be SVG or PNG, not WebP.

**One-color icons.** Draw one solid shape in black (`toolbar` in white). The app uses only the *shape* and colors it to match the theme, so shading, gradients and second colors are lost. Cut details out as real holes, not white paint. Keep lines at least 2 units thick, and convert strokes and text to outlines.

**Full-color sizes when sending PNG or WebP**

- `logo`: 512 × 512 px. It must read on both dark `#222639` and pale `#F1F3F9`.
- `empty`: 336 px tall, up to 900 px wide. Check it on both backgrounds too.
- `header-dark` and `header-light`: 1032 × 111 px. The title sits on the left and three buttons on the right, so keep both ends calm. Dark needs white text to stay easy to read, and light needs black text. The sides are cropped slightly in the smaller panels. A theme with no picture stays plain.
- `thumbnail`: 1280 × 720 px, PNG. It can also be built from a screenshot if you'd rather skip it.

## Colors and shapes

The panel borrows its background, text and accent colors from each person's Owlbear theme, so it always matches the room. These are the usual values:

| | Dark theme | Light theme |
| --- | --- | --- |
| Panel | `#222639` | `#F1F3F9` |
| Text | `#FFFFFF` | near black |
| Accent | `#BB99FF` | `#6B47B2` |
| Good: natural 20, healing, connected | `#6EE7B7` | `#04684C` |
| Bad: natural 1, damage | `#FDA4AF` | `#B01236` |
| Whispers and notices | `#FCD34D` | `#854305` |

**To change the look, edit `art/skin.css`.** It's one short file with a note beside each value: colors, fonts, corner roundness and how strong the tints are. If you'd rather not touch it, list the changes in a note and they'll be made for you.

- Keep small text at a contrast of at least 4.5 to 1.
- Good and bad must differ in brightness or shape as well as hue, for color-blind players. The `crit` and `fumble` shapes should be impossible to mix up.
- Fonts now: **Inter** for words, **JetBrains Mono** for numbers. For a new font, send the WOFF2 file with a license that allows use on a website. Pick one whose digits all have the same width.

## Panel sizes

| Size | Pixels | Shows |
| --- | --- | --- |
| Mini | 306 × 124 | Latest roll only |
| Compact (standard) | 324 × 420 | About 8 rolls |
| Cozy | 344 × 520 | Rolls with their dice |

Each row is 32 px tall and each result pill 22 px. Please keep mockups to these sizes. The panel can't float freely or cast a shadow outside its own edge, because Owlbear draws the frame.

## How to send it back

One zip, laid out like this, with these exact lowercase names:

```
roll-call-art.zip
├── toolbar.svg
├── logo.svg
├── crit.svg
├── fumble.svg
├── empty.svg
├── header-dark.png
├── header-light.png
├── thumbnail.png
├── skin.css            (only if you changed it)
├── notes.txt           (anything we should know)
└── kinds/
    ├── attack.svg
    ├── damage.svg
    ├── heal.svg
    ├── check.svg
    ├── save.svg
    ├── initiative.svg
    ├── death.svg
    ├── spell.svg
    ├── feature.svg
    └── custom.svg
```

Use `.png` in place of `.svg` wherever you like, but send only one format per item. Please keep your layered originals yourself.

**Before you send it**

- [ ] Every icon still reads at its "Seen at" size
- [ ] One-color icons are one solid shape on a transparent background
- [ ] `logo` and `empty` look right on both dark and pale
- [ ] Text and strokes are converted to outlines
- [ ] Names match the list exactly
