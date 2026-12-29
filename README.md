# Roll Call

![Roll Call beside a battle map, in dark and light](art/thumbnail.png)

A compact log of your table's D&D Beyond rolls for [Owlbear Rodeo](https://www.owlbear.rodeo). It takes the place of the Owl20 panel in the room and uses the same browser extensions.

- One row per roll, with the attack and its damage side by side
- Level, race, class and subclass beside each name, read from the character sheet and shortened to fit
- Matches Owlbear's dark and light themes
- Mini, compact and cozy sizes
- Click a row for its dice and full spell text
- Filters for combat, checks and whispers
- Keeps listening while closed and counts what you missed

## Set up the room (GM)

1. In your [Owlbear profile](https://www.owlbear.app/profile), choose **Add Extension** and paste:

   ```
   https://e1984.github.io/owl20-roll-call/manifest.json
   ```

2. Open your room's extension list and turn on **Roll Call**.
3. Turn off the old **Owl20** room extension, so each roll shows in one place only.

Everyone in the room now sees the rolls.

## Send your rolls (anyone with a character)

If Owl20 already works for you, there's nothing to do. If not:

1. Install [Beyond20](https://beyond20.here-for-more.info) and the [Owl20 browser extension](https://owl20.uberdragon.org/player-setup.html). Keep both on.
2. In Beyond20's options, find the list of custom domains and add `https://www.owlbear.rodeo/*`.
3. Reload Owlbear and your character sheet, then roll.

The panel says **Live** once it hears from Beyond20. Until then it says **Listening** and still shows everyone else's rolls.

## Good to know

- **After leveling up,** reload the character sheet, then open its **Features & Traits** tab once. Beyond20 reads the level and class when the sheet loads, and the subclass from that tab. The next roll updates every heading for that character. On older characters the subclass is worked out from their features, so a homebrew one may not show.
- **Whispers** show only for the roller and the GM. Owlbear can't send to just one person, so a whisper does reach every browser and is dropped there. Someone skilled with developer tools could find it, so don't rely on this for real secrets.
- **Hidden monster names** are removed before anything is sent.
- **Clearing** the log clears only yours. It's kept in your browser for up to 12 hours and holds the last 100 rolls.
- **Follow-up damage** joins its attack if it's rolled within 15 seconds.
- **The GM's display settings** can become the room's default. Players can still choose their own.
- The old Owl20 panel can add initiative rolls to Owlbear's turn tracker, play a dice sound and link to character sheets. Roll Call doesn't do these yet.

## Privacy

There's no server, account or tracking. Rolls travel through Owlbear to the people in your room. Beyond20 also hands over the full character sheet and its own settings, which can include private Discord keys. Roll Call takes only the roll, a few words describing the character and four yes/no facts about the settings. The rest is never stored or sent.

## For developers

```
npm install
npm test            # reading, pairing and layout, using messages captured from Beyond20's own code
npm run build
npm run test:e2e    # a GM and players in a stand-in room (needs Playwright)
```

Art goes in `art/` (see [ART-BRIEF.md](ART-BRIEF.md)). Anything missing falls back to text or a stock icon. The site's address must contain `owl20`, because that's how the browser extension finds the panel.

## Credits

Works with [Beyond20](https://beyond20.here-for-more.info) and [Owl20](https://owl20.uberdragon.org), but isn't made or endorsed by either, or by Owlbear Rodeo, D&D Beyond or Wizards of the Coast. Stock icons by [Lucide](https://lucide.dev).
