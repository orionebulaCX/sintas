# Sintas game layer: Kawan

Goal: make survival knowledge a 2-minute daily habit, so the knowledge is already in people's heads when a crisis comes. The fun follows the "go outside, collect, evolve" loop that location games made popular. The characters are an **original** creature family, and the interface keeps the calm, one-focus simplicity of habit-tracker apps.

## The creatures
- **One Kawan per species** (170 today). New species added to `data/species/*.json` automatically get a Kawan.
- Drawn in code (`src/game/Kawan.tsx`), so there are no image files and they work offline. Each body shape comes from what the species is (tuber, leaf, shell, fin, cap…). Colours come from its group. Batik markings (kawung or parang) appear at stage 2 and cover the body at stage 3, where a small gold ornament is added.
- The aura uses the species' **safety colour**. Toxic and deadly species are **warning spirits** with thorns and a frown, so a child learns "spiky Kawan = don't eat".
- Names teach the real local name: *Bayi Gadung → Remaja Gadung → Penjaga Gadung* (Baby → Young → Guardian).

## Loop
| Action | Reward |
|---|---|
| Daily challenge (5 questions: species, lookalikes, disasters, first aid) | +10 XP per correct answer, +20 on finishing, streak +1, ring segment 1 |
| Open a species or Kawan page (first time each day) | +5 XP, Kawan marked "seen", ring segment 2 |
| Befriend: pass 3 questions about that species (all correct) | +25 XP, Kawan joins at stage 1 |
| Walk with the app open (GPS; vehicle speeds ignored) | Walking eggs hatch at 1 / 2 / 5 km; 500 m completes ring segment 3 |
| Tick a go-bag checklist item | Ring segment 3; full checklist earns the "Ready bag" badge |
| Correct answers | Knowledge egg hatches every 10 |
| Log a real sighting ("I saw it in the wild") | +15 Kawan XP. The app states clearly that **seeing ≠ safe to eat** |
| Kawan XP 40 / 100 | Evolves to Young / Guardian |

Player levels: Beginner → Tracker → Explorer → Forest Guardian → Survival Expert. There are 13 badges.

## Safety rules built into the game
1. Nothing ever rewards eating, tasting or touching a wild species.
2. **Emergency mode:** when a severe event (severity ≥ 3 or tsunami potential) is within your alert radius in the last 12 h, or you switch it on yourself, the Today screen becomes an emergency card ("What to do now" plus SOS). The ring, streak prompts and walking rewards pause.
3. Wrong options in hand-written questions are real, dangerous myths (sucking snake venom, toothpaste on burns, drinking seawater), so playing actively un-teaches them.
4. Walking asks people to watch the road. Speeds over 25 km/h don't count.

## Files
`src/game/Kawan.tsx` (art), `state.ts` (XP, streaks, eggs, badges, crisis), `quiz.ts` (generated + 33 curated questions), `walk.ts` (GPS tracker); screens in `src/pages/Today.tsx`, `KawanPages.tsx`, `Quiz.tsx`, `Walk.tsx`. Game progress is saved on the device and included in the offline export file.
