# Content template: every label in the app

Fill in **Your text**, then give it to Claude (or edit `js/content.js` yourself; the rules are at the top of that file).

**Limits** (the test `node tools/test-content.js` measures with the real card font and is the final judge):
- **Title**: ONE line on the card, about **16 letters** (wide letters like M and W take more room). Shown in CAPITALS.
- **Text**: at most **TWO lines**, about **36 letters**.
- **Element / arch name**: about **18 letters** (it also appears in the dot name tag above the facade; longer names shrink a little, max ~24 letters).
- Every text below is a **DRAFT** written by Claude. Please check it against the Measured Drawing Report.
- Room on the card now: `title 401/444 px` means the title uses 401 of 444 pixels; `2 lines` means the text uses 2 of 2 lines.

When everything is final, say **"final content"**: Claude turns on `FINAL_CONTENT = true`, and the test then fails if anything is still marked draft.

## arch / horseshoe
**Name:** Horseshoe Arch  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 16) | Your text (≤ 36) |
|---|---|---|---|---|---|
| `curve` | Horseshoe curve | Curves in past a half-circle. | title 401/444 px · 2/2 lines |  |  |
| `ring` | Arch ring | White ring, a slight point on top. | title 227/444 px · 2/2 lines |  |  |
| `impost` | Impost block | Moulded block where the arch rises. | title 309/444 px · 2/2 lines |  |  |
| `grille` | Fan-light grille | Iron bars fan out above the gate. | title 386/444 px · 2/2 lines |  |  |

## arch / pointed
**Name:** Pointed Arch  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 16) | Your text (≤ 36) |
|---|---|---|---|---|---|
| `apex` | Pointed apex | Two curves meet at a point. | title 307/444 px · 2/2 lines |  |  |
| `curve` | Inward curve | Turns inward where it springs. | title 319/444 px · 2/2 lines |  |  |
| `column` | Slender column | Thin columns carry the arcade. | title 378/444 px · 2/2 lines |  |  |
| `balustrade` | Balustrade | Low pierced wall on the verandah. | title 277/444 px · 2/2 lines |  |  |

## arch / rounded
**Name:** Rounded Arch  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 16) | Your text (≤ 36) |
|---|---|---|---|---|---|
| `round` | Round arch | A half-circle over the wide bays. | title 270/444 px · 2/2 lines |  |  |
| `curve` | Inward curve | Turns inward below its centre. | title 319/444 px · 2/2 lines |  |  |
| `capital` | Column + capital | A tall block above each column. | title 402/444 px · 2/2 lines |  |  |
| `pier` | Banded pier | Brick with white plaster bands. | title 278/444 px · 2/2 lines |  |  |

## tower
**Name:** Octagonal Corner Tower  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 16) | Your text (≤ 36) |
|---|---|---|---|---|---|
| `jali` | Jali windows | Lattice crowns on all 8 faces. | title 316/444 px · 2/2 lines |  |  |
| `front` | Front arches | 3 round arches at one level. | title 319/444 px · 2/2 lines |  |  |
| `stair` | Stair openings | Two step up with the spiral stair. | title 347/444 px · 2/2 lines |  |  |
| `doors` | Verandah doors | Ground + first floor. | title 381/444 px · 1/2 lines |  |  |
| `blind` | Blind arches | 5 pointed arches on the outer faces. | title 306/444 px · 2/2 lines |  |  |

## dome
**Name:** Dome  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 16) | Your text (≤ 36) |
|---|---|---|---|---|---|
| `finial` | Stepped finial | Stacked rings and a tall spire. | title 341/444 px · 2/2 lines |  |  |
| `onion` | Onion dome | Mughal bulb shape on a round drum. | title 260/444 px · 2/2 lines |  |  |
| `small` | Small domes | 8 little domes, each with a finial. | title 294/444 px · 2/2 lines |  |  |
| `parapet` | Serrated parapet | Pointed petals around the base. | title 424/444 px · 2/2 lines |  |  |

## pilaster
**Name:** Pilaster  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 16) | Your text (≤ 36) |
|---|---|---|---|---|---|
| `chhatri` | Chhatri | Domed pavilion with a wide eave. | title 181/444 px · 2/2 lines |  |  |
| `crown` | Crown arch | Half-circle crown, petal edge. | title 282/444 px · 2/2 lines |  |  |
| `pier` | Stepped pier | Banded layers step out from the wall. | title 300/444 px · 2/2 lines |  |  |
| `entrance` | Entrance arch | Horseshoe arch with a fan grille. | title 353/444 px · 2/2 lines |  |  |

## brick
**Name:** Red & White Brick  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 16) | Your text (≤ 36) |
|---|---|---|---|---|---|
| `bond` | Brick bond | Bricks overlap row by row. | title 256/444 px · 2/2 lines |  |  |
| `band` | White band | 'Blood and bandage' plaster stripes. | title 266/444 px · 2/2 lines |  |  |
| `red` | Red brick | Exposed clay gives the warm red. | title 223/444 px · 2/2 lines |  |  |
| `plinth` | Plinth | Protects the wall from rain splash. | title 155/444 px · 2/2 lines |  |  |

## arch (the frame of 3)
**Name:** Arches  ·  your name: ________________________

## Building intro (for later use)
DRAFT: "Built in 1905 and designed by A.B. Hubback, this building first served the Federated Malay States Railways. Today it is the National Textile Museum."

Your text: ______________________________________________

## Buttons and messages
All the other words (buttons, hints, messages) are in `js/content.js` under `ui:`. They are not drafts, but you can change them too. Keep them short: buttons ≤ 14 letters.
