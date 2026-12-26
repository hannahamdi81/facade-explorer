# Content template: every label in the app

**The label texts are final as they are (Hanna's decision, 2026-12-26). Nothing to fill in or check. The rest of this sheet is only kept as a reference.**

Fill in **Your text**, then give it to Claude (or edit `js/content.js` yourself; the rules are at the top of that file).

**Limits** (the label cards are small: about 1/5 of the phone screen wide. The test `node tools/test-content.js` measures with the real card font and is the final judge):
- **Title**: ONE line on the card, about **11 letters** (wide letters like M and W take more room). Shown in CAPITALS.
- **Text**: at most **TWO short lines**, about **22 letters** in total.
- **Element / arch name**: about **18 letters** (it also appears in the dot name tag above the facade; longer names shrink a little, max ~24 letters).
- Every text below is a **DRAFT** written by Claude. Please check it against the Measured Drawing Report.
- Room on the card now: `title 215/434 px` means the title uses 215 of 434 pixels; `2/2 lines` means the text uses 2 of 2 lines.

When everything is final, say **"final content"**: Claude turns on `FINAL_CONTENT = true`, and the test then fails if anything is still marked draft.

## arch / horseshoe
**Name:** Horseshoe Arch  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 11) | Your text (≤ 22) |
|---|---|---|---|---|---|
| `curve` | Curve | Past a half-circle | title 215/434 px · 2/2 lines |  |  |
| `ring` | Arch ring | White, a slight point | title 348/434 px · 2/2 lines |  |  |
| `impost` | Impost | Block where it rises | title 241/434 px · 2/2 lines |  |  |
| `grille` | Fan grille | Iron fan over gate | title 371/434 px · 2/2 lines |  |  |

## arch / pointed
**Name:** Pointed Arch  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 11) | Your text (≤ 22) |
|---|---|---|---|---|---|
| `apex` | Apex | Two curves meet | title 171/434 px · 2/2 lines |  |  |
| `curve` | Curve | Turns in at the base | title 215/434 px · 2/2 lines |  |  |
| `column` | Columns | Slim, carry the arcade | title 308/434 px · 2/2 lines |  |  |
| `balustrade` | Balustrade | Low pierced wall | title 424/434 px · 2/2 lines |  |  |

## arch / rounded
**Name:** Rounded Arch  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 11) | Your text (≤ 22) |
|---|---|---|---|---|---|
| `round` | Round arch | Half-circle, wide bay | title 414/434 px · 2/2 lines |  |  |
| `curve` | Curve | Turns in, low | title 215/434 px · 2/2 lines |  |  |
| `capital` | Capital | Tall block on a column | title 272/434 px · 2/2 lines |  |  |
| `pier` | Pier | Brick + white bands | title 148/434 px · 2/2 lines |  |  |

## tower
**Name:** Octagonal Corner Tower  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 11) | Your text (≤ 22) |
|---|---|---|---|---|---|
| `jali` | Jali | Lattice on all 8 faces | title 145/434 px · 2/2 lines |  |  |
| `front` | Arches | 3 round, one level | title 255/434 px · 2/2 lines |  |  |
| `stair` | Stairs | Step up the stair | title 228/434 px · 2/2 lines |  |  |
| `doors` | Doors | Ground + first floor | title 215/434 px · 2/2 lines |  |  |
| `blind` | Blind arch | 5 on the outer faces | title 388/434 px · 2/2 lines |  |  |

## dome
**Name:** Dome  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 11) | Your text (≤ 22) |
|---|---|---|---|---|---|
| `finial` | Finial | Rings + a tall spire | title 212/434 px · 2/2 lines |  |  |
| `onion` | Onion dome | Mughal bulb on a drum | title 399/434 px · 2/2 lines |  |  |
| `small` | 8 domes | Each with a finial | title 278/434 px · 2/2 lines |  |  |
| `parapet` | Parapet | Petals at the base | title 298/434 px · 2/2 lines |  |  |

## pilaster
**Name:** Pilaster  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 11) | Your text (≤ 22) |
|---|---|---|---|---|---|
| `chhatri` | Chhatri | Domed, wide eave | title 277/434 px · 2/2 lines |  |  |
| `crown` | Crown arch | Half-circle, petal edge | title 433/434 px · 2/2 lines |  |  |
| `pier` | Pier | Bands step out | title 148/434 px · 2/2 lines |  |  |
| `entrance` | Entrance | Horseshoe + fan grille | title 349/434 px · 2/2 lines |  |  |

## brick
**Name:** Red & White Brick  ·  your name: ________________________

| key | Draft title | Draft text | Room now | Your title (≤ 11) | Your text (≤ 22) |
|---|---|---|---|---|---|
| `bond` | Brick bond | Rows overlap | title 392/434 px · 2/2 lines |  |  |
| `band` | White band | 'Blood and bandage' | title 407/434 px · 2/2 lines |  |  |
| `red` | Red brick | Warm bare clay | title 341/434 px · 2/2 lines |  |  |
| `plinth` | Plinth | Guards from splash | title 238/434 px · 2/2 lines |  |  |

## arch (the frame of 3)
**Name:** Arches  ·  your name: ________________________

## Building intro (for later use)
DRAFT: "Built in 1905 and designed by A.B. Hubback, this building first served the Federated Malay States Railways. Today it is the National Textile Museum."

Your text: ______________________________________________

## Buttons and messages
All the other words are in `js/content.js` under `ui:`, in English. `{ en: "…" }` = an instruction (shown big), just a text = a small button or a name.

| key | Text |
|---|---|
| `appName` | Facade Explorer |
| `museum` | Muzium Tekstil Negara |
| `startTitle` | QR done! Now scan the CARD |
| `step1` | Point the camera at the whole card |
| `step2` | Wait, the museum pops up! |
| `allowHint` | Tap "Allow" if your phone asks |
| `startButton` | Start |
| `startLoading` | Loading {n} % |
| `gettingReady` | Getting ready… |
| `updating` | Updating… |
| `startingCamera` | Starting camera… |
| `scanHint` | Fit the whole card in the frame |
| `scanTip` | Scan the whole card, not just the QR |
| `cardFound` | Card found! |
| `lostHint` | Point back at the card |
| `canMove` | You can move away from the card now |
| `exploreButton` | Explore the facade |
| `tipDot` | Tap a numbered dot |
| `tipDrag` | Drag to turn, pinch to zoom |
| `tipAnimate` | Tap Animate to see its parts |
| `tipArch` | Tap an arch |
| `allExplored` | Well done! You explored it all |
| `cameraTitle` | Camera needed |
| `cameraText` | Tap "Allow" when your phone asks |
| `cameraBlockedIphone` | Tapped "Don't Allow"? Safari: tap the icon next to the web address → Website Settings → Camera → "Allow" |
| `cameraBlockedAndroid` | Tapped "Block"? Chrome: tap ⋮ → Site controls → Permissions → Camera → "Allow" |
| `tryAgain` | Try again |
| `inappTitle` | Open in Chrome or Safari |
| `inappText` | The camera may not work here |
| `inappSteps` | Tap ⋮ or …, then "Open in browser" |
| `inappChrome` | Open in Chrome |
| `inappCopy` | Copy link |
| `inappCopied` | Link copied. Paste it into Chrome or Safari |
| `inappContinue` | Try here anyway |
| `progress` | {n} / {total} explored |
| `restart` | Restart |
| `arcoreText` | Want full AR? Install Google Play Services for AR (free) |
| `playStore` | Open Play Store |
| `arcoreRetry` | Try room AR again |
| `roomReopenFailed` | AR could not reopen. Using camera mode |
| `back` | Back |
| `animate` | Animate |
| `assemble` | Assemble |
| `allArches` | All arches |
| `modelFailed` | Sorry, this model could not open |
| `snapFacadeTitle` | The Facade |
| `snapHint` | Tap for a photo, hold for a video |
| `snapHintHandsFree` | Tap to start and stop |
| `backToRoom` | Back to room AR |
| `snapRoom` | This phone can't take the photo in this mode |
| `snapSwitch` | Switch to camera mode |
| `snapOr` | Or use your phone's screenshot |
| `save` | Save |
| `share` | Share |
| `retake` | Retake |
| `yourPhoto` | Your photo |
| `photoFailed` | Sorry, the photo did not work |
| `videoFailed` | Sorry, the video did not work |
| `micRefused` | The mic is off. Your video still records, without your voice |
| `noSound` | This video has no sound. Your phone can't record it |
| `glLostText` | The picture stopped |
| `glLostButton` | Tap to continue |
| `editMode` | Edit mode: tap the facade |
| `signHeading` | 2 scans: the QR, then the CARD |
| `signScan` | Scan the QR code |
| `signSmall` | Open in Chrome or Safari. Tap "Allow" if your phone asks |
