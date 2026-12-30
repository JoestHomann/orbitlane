# orbitlane
Clickable prototype

Open `index.html` in a browser. No build step, no server, no internet connection needed.

## Demo path (about 2 minutes)
1. Start page: click **Find a capability** and pick **Test a chip or sensor in orbit**, then the size **Palm of a hand** and low power
1. Start page: click **Find a capability** and pick **Test a chip or sensor in orbit**.
2. Go through the three steps with **Fits in a palm** and **A bike light**. The dark panel translates the answers into technical requirements.
4. **Request a quote**, fill in the form, then use **Demo: skip to next stage** twice under My requests. Accept the brokerage terms to see the provider's name, then accept the quote. After the last stage you can write a review, which then shows on the offer page.

To start over, use **Delete everything stored here** on the Privacy page.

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
- The 5% commission and the $2,500 minimum fee are model assumptions (slide 8). Both are set at the top of `data.js`.
- Satellite and operator figures on the start page come from slide 5 of the interim presentation (7 January 2027). Launch costs with years come from two NASA Ames papers, linked on the page.
- Provider profiles are sample data. Reviews only appear if you write one yourself in the demo.

## To be decided by the team
All of these are constants at the top of `data.js`:
- `TERMS_MONTHS`: how long an order with an introduced provider has to go through orbitlane (12 months, decided)
- `REPLY`: the promised answer time (target: two working days for a first personal answer). `SEARCH_TIME`: target for the provider search (ten working days)
- `STUDY_PRICE`: example price of a feasibility study ($4,000, about 5 to 7 working days for one person)
- `IMPRINT`: names, postal address and phone are filled in. `info@orbitlane.eu` is marked as planned until you have registered the domain. Then remove `planned`; the site then also shows a contact line for pilot customers

## Before this goes public
Register the domain and activate the email in `IMPRINT` (`data.js`). Have Impressum and privacy text checked before you collect real requests.

## Licences
Plus Jakarta Sans and IBM Plex Sans: SIL Open Font License 1.1. Earth image: own rendering, made from the Earth and cloud textures shipped with the npm package three-globe (MIT).
