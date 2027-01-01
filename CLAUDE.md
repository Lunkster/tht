# Instruktioner för Claude – THT golfapp

- Läs först Obsidian `Projekt/THT/THT-golfapp.md` (tågordning), `THT-logg.md` (loggen) och `THT-krav.md`.
- Följ skillen `obsidian-projekt`: logga i `THT-logg.md` (egen anteckning sedan 2026-10-18), temporära filer i `~/Dokument/Claude/THT/`, aldrig i Obsidian.
- Schemaändringar: ny numrerad fil i `supabase/` + `apply_migration` mot projekt `nlvgisjssbjethumvgdz`. Kör `get_advisors` efteråt. Uppdatera `docs/datamodell.md` och kopian i Obsidian `THT-datamodell.md`.
- Lagra aldrig härledda värden (poäng m.m.) – lägg logiken i vyerna.
- Inga personuppgifter, dumpar eller nycklar (utom publishable key) i repot.
- Reservläge (`reserv.js`): `?reserv=1` läser från en skrivskyddad kopia om Supabase ligger nere, `?reserv=0` går tillbaka. Reservens adress får **aldrig** stå i repot – appen frågar efter den. Nya databasanrop ska gå via `hamta()` och allt som skriver ska börja med `stoppaSkrivning()`.
