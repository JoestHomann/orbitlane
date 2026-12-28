# orbitlane
Clickable prototype

Open `index.html` in a browser. No build step, no server, no internet connection needed.

## Demo path (about 2 minutes)
1. Start page: click the example **test a sensor**
2. Go through the three steps. The dark panel translates the answers into technical requirements.
3. Results: the existing-capability route is ruled out, hosted payloads fit. Tick two offers and open **Compare**.
4. **Request a quote**, fill in the form, then use **Demo: skip to next stage** under My requests.

To start over, delete the request and choose an example on the start page again.

## Files
| File | Content |
|---|---|
| `data.js` | Offers, needs, sizes, budgets, request stages. Edit texts and numbers here. |
| `app.js` | Pages, matching logic, forms |
| `art.js` | Logo and satellite drawing |
| `styles.css` | Corporate design: colours, type, layout |
| `assets/` | Logo, Earth image, fonts |
| `orbitlane-prototype.html` | Everything in one file, for sending. Copy of the current state, does not update by itself. |

## What is real and what is not
- All offers, prices, lead times and orbits are **sample data**.
- Forms send nothing. Entries stay in the browser (localStorage).
- The 5% commission is a model assumption (slide 8). The $2,500 minimum fee for small orders is only a placeholder in the speaker notes. Both are set at the top of `data.js`.
- Market figures on the start page come from slide 5 of the interim presentation (7 January 2027).

## Licences
Plus Jakarta Sans and IBM Plex Sans: SIL Open Font License 1.1. Earth image: own rendering, made from the Earth and cloud textures shipped with the npm package three-globe (MIT).
