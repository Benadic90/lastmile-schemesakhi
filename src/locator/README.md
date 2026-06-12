# `src/locator/` — CSC / PIN Locator

**Phase:** P3 · **Owner:** Surface

Resolves a 6-digit PIN or a WhatsApp location share to lat/lng (via Nominatim),
then queries the PostGIS `CSC` table for the nearest K Common Service Centres.

See `docs/MODULES.md` §11 and `docs/SRS.md` FR10.
