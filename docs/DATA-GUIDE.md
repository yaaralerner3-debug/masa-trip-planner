# How to write destination data for "מסע"

The app is a Hebrew trip planner for long backpacking trips (the Israeli "big trip" after the army).
All destination data is static TypeScript in `src/data/*.ts`. The schema is `Destination` / `Activity` in `src/types.ts`. Read it first.

## Study these examples before you write anything
- A country: `id: 'vietnam'` in `src/data/seAsia.ts` (also `thailand`).
- A place: `id: 'ha-giang-loop'` and `id: 'hoi-an'` in the same file.
- Copy their style, length and level of practical detail. All text is Hebrew. The `en`, `wiki` and `commonsQuery` fields are English.

## Hard rules
1. **Real places, real facts.** Coordinates must be accurate to about 0.01°. `wiki` must be the exact title of an existing English Wikipedia article, because the app uses it to load real photos. Airports are real IATA codes, and only for an airport within about an hour of the place. Bus, ferry and airline operator names must be real.
2. **Never invent reviews, quotes or traveler testimonials.** `pros`, `cons` and `tips` are editorial assessments in our own voice, such as "מומלץ להגיע מוקדם בבוקר". Never write "a traveler said…".
3. **Entry rules for Israeli passport holders** go in `visaIL` on the country. Be accurate and conservative, and always append the `VERIFY` constant (copy its definition from `seAsia.ts`). If a country is problematic for Israelis, say so plainly.
4. **Every `id` is kebab-case and globally unique.** Before using an id, run `grep -rn "id: '<id>'" src/data`. Each place's `country` must be the id of a country entry (an existing one, or one in your own file).
5. **Costs** are `[budget, mid, comfort]` in USD per person per day: bed, food and local transport, excluding tours. Activity `cost` is USD per person.
6. **Stay days** (`stay.min/ideal/max`) and the Hebrew `why` must be realistic for a backpacker.
7. **Seasons.** `best` and `ok` are month numbers. Set `strictSeason: true` when the off-season means closed or dangerous, such as high passes, huts that are shut, or monsoon seas.
8. **Day trips.** An attraction you visit for a day from a town gets `base: '<town id>'`. Islands reached by boat get `islandAccess`.
9. **Every country** needs `core` (3–6 must-see place ids), `currency`, `visaIL`, `busOps`, `airlines` and `languages`. Give countries `activities: []`.

## New fields (use them!)
- `interests` may include the new tags `surf`, `cooking` (cooking classes), `courses` (dive certification, yoga teacher course, muay thai, language, climbing course…), `motorbike` (riding trips) and `unique` (special experiences such as a hot-air balloon, a festival, a desert night or a glacier hike). Tag activities with them too.
- `Activity.level`: `'beginner' | 'all' | 'advanced'`. Use it for surf lessons, dive courses, technical treks and the like. Example: `{ id: 'surf-lessons', he: 'שיעורי גלישה למתחילים', days: 3, cost: 90, tags: ['surf', 'courses'], level: 'beginner' }`.
- `hidden: true` marks a quiet, lesser-known gem that is still reasonable to reach. Add 1–2 per country, and they must be real.
- `book: [{ what, ahead }]` lists what must be booked in advance and how long before, in Hebrew. Examples: `{ what: 'היתר לטרק ב-Great Walks (בקתות)', ahead: '3–6 חודשים, נפתח ביוני' }`, `{ what: 'שייט לילה במפרץ', ahead: 'כמה ימים' }`. Only add real requirements.
- `tips: { worth: [...], skip: [...] }` holds 2–3 short Hebrew points each: what is really worth it, and what is overrated or skippable, in the style of big-trip travelers' common wisdom but in our voice. Add it to most places.

## Quality bar
- About 6–10 places per country, covering the classics *plus* treks, islands and beaches, nature reserves, food and cooking, surf where it exists, motorbike routes and quiet gems. Think "this is the big trip; what would a well-informed friend tell me".
- Each place should have 3–6 activities with realistic `days` and `cost`. Mark the ones a typical visit includes as `core: true`.

## Check your work
- `cd /home/user/trip-planner && npx tsc --noEmit 2>&1 | grep "src/data/<your file>"` must print nothing. Other files may show errors while the app is being changed; ignore those.
- `npx vitest run tests/engine.test.ts -t "data"` must show the data validation passing (no duplicate ids, valid countries and bases).
