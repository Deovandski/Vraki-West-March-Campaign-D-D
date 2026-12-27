# Maps

## The West March travel map

[![The Vraki West March travel map: the world map with coloured circles along the roads and sea lanes between places](web/west-march-map-2400.jpg)](Vraki%20World%20Map%20-%20West%20March.png)

The table map for the West March: the world map with **circles drawn along the roads and sea lanes connecting places**. Each road has its own colour so you can follow it across the map, and every waterway is blue: the sea lanes are **deep blue**, with their circle numbers in blue, the lakes and rivers are **teal**, with their numbers in teal, and the Cruro swamps are **deep green**, with their numbers in green (Deovandski, 2026-12-22, HusbandOutWorld's World Map Q&A, M31).

- **Full size, for printing:** [Vraki World Map - West March.png](Vraki%20World%20Map%20-%20West%20March.png) (8000 × 4000, 34 MB). It's a 2:1 map: print it 24 × 12 in, 36 × 18 in or bigger. Its circles are hand-drawn and older than the lore map's: the circles themselves are now drawn by code from the lore site's data (Deovandski's ruling, 2026-12-19), so newer ones like #269 and the village roads' are only on the website's travel map.
- **For screens:** [2400 px](web/west-march-map-2400.jpg) and [5000 px](web/west-march-map-5000.jpg) copies. The website has the map with zoom and pan.

### How to use it
1. **Count the circles** between where the party is and where it's going. Count every circle on the way. A circle next to a town counts for every road that leaves from it, and where two roads share circles (like the two deep blue circles just north of Sanbi), count them on both.
2. **Each circle is 1, 2 or 3 days of travel. The DM chooses**, trip by trip, to make the journey shorter or longer. Forway to Sanbi is 6 circles: 6 days at Fast, 12 at Standard, 18 at Slow.
3. **Keep a shared copy** and mark the circles your parties have traveled or explored. DMs can draw new circles as parties push into unknown land. On the website's travel map, the DM can mark a route's circles as traveled, and the marks stay in that browser.

### Circle numbers: the road tracking tool
These road circles are the official road tracking tool for #HusbandOutWorld, and their **source of truth is the lore site's** [Interactive World Map](https://www.husbandoutworld.com/lore/map/): every circle's number (left to right, top to bottom), place and colour, and every road's circles, are in its [world-map.json](https://www.husbandoutworld.com/data/world-map.json). The website's travel map is the same map, copied from [Vraki Atlas](https://github.com/Deovandski/vraki-atlas) on every deploy, with the route you pick ringed and the circles you've traveled marked. It has the places, villages and landmarks too; the **Regions** (Forests, Highlands, Lowlands, Open Land, Swamps, Water and Economic); **Fauna, Flora and Beasts** (where each creature and plant of the lore lives, one entry at a time); the **Factions** and **Danger types** layers (who holds each area, where bandits and nature are the danger, and the Hash bands); and the lands past the map's edge (Newland, Whiteland, Woodland and Sunland). Tick them in the map's Layers list.

**The circle counts and the "On the map" colours below come from that file; don't change them by hand.** A road changes in the HusbandOutWorld repo (`content/world-map.json`, where road counts are Deovandski's to rule). Every deploy copies the new counts and colours into this table before it builds the site, and `node tools/world-map.js sync` does the same here, to commit.

Full rules: [Travel by Circles](../D&D%20Campaign/01%20-%20Travel%20by%20Circles.md).

## Route lengths
How many circles each road or sea lane on the map takes. For a trip through several places, add up the legs (Forway → Sanbi → Cruro is 6 + 10 = 16 circles). The encounter table is a suggestion for which [Events & Encounters](../D&D%20Campaign/07%20-%20Events%20&%20Encounters.md) table to roll on; switch it when a trip crosses into other country (the travel planner does, circle by circle, from the lore map's zones). The open Gandew desert's circles are golden; the yellow circles round it, out of Flatland and Sundeath and on the road from Sundeath to Midridge, are the desert's edge, where you roll The Desert's Edge whatever the road's table (Deovandski, 2026-12-22; the travel planner does it for you). Where two roads join the same places, the longer one names a place it passes in brackets: Triangle to Endlessfog is 15 circles on the northern lane, or 17 by Sandwich. Players pick where they're going, not the road; the website takes the fewest circles.

| From | To | Circles | On the map | Encounter table |
|---|---|---|---|---|
| Forway | Sanbi | 6 | cyan | Delta & Sanbi Forests |
| Forway | Flatland | 7 | purple | The Plains |
| Forway | Deltacross | 7 | grey | Delta & Sanbi Forests |
| Forway | Bahyum | 9 | red | Buhraies Plains |
| Forway | Triangle | 14 | teal down the stream past Lakeeye, then deep blue past Forway's lighthouse | Sea & Islands |
| Bahyum | Tolerideme | 4 | red | Buhraies Plains |
| Tolerideme | Wingarest | 3 | teal | Buhraies Plains |
| Tolerideme | Waterfall | 3 | teal | Buhraies Plains |
| Bahyum | Waterfall | 9 | red, then teal across the Tolerideme Sea, a lake route | Buhraies Plains |
| Waterfall | Wingarest | 4 | teal | Buhraies Plains |
| Sanbi | Waterfall | 5 | deep blue, then teal up the river | Lakes & Rivers |
| Sanbi | Cruro | 10 | deep blue, then teal up the river, then deep green through the swamps | Cruro Swamps & Sanbi Coast |
| Waterfall | Cruro | 10 | teal, then deep green through the swamps | Cruro Swamps & Sanbi Coast |
| Cruro | Tastyleaf | 5 | deep green | Cruro Swamps & Sanbi Coast |
| Tastyleaf | Hifuna | 6 | deep green, then light blue, to the north edge | Hifuna |
| Flatland | Gandew | 10 | yellow by Flatland, then golden | Gandew Desert |
| Flatland | Sundeath | 18 | yellow by Flatland, then golden | Gandew Desert |
| Gandew | Sundeath | 19 | golden, then yellow by Sundeath | Gandew Desert |
| Flatland | Fuhrair | 5 | white | Fuhrair Mountains |
| Flatland | Hifuna | 11 | teal across the lake, then grey to the north edge | Hifuna |
| Old Fuhrair | Freeish | 13 | white | Fuhrair Mountains |
| Sundeath | Sweetlake | 7 | yellow, orange, then teal across Sweetlake | Freeish Forests |
| Sundeath | Blood | 10 | yellow, then orange | Freeish Forests |
| Sweetlake | Blood | 5 | teal across Sweetlake, then orange | Freeish Forests |
| Blood | Freeish | 4 | orange | Freeish Forests |
| Freeish | Deltacross | 5 | orange, then teal into Deltacross | Freeish Forests |
| Freeish | Ganyrami | 3 | orange | Freeish Forests |
| Deltacross | Triangle | 12 | grey, teal at the delta, then deep blue | Sea & Islands |
| Freeish | Triangle | 15 | teal down the river, then deep blue along the south coast | Sea & Islands |
| Ganyrami | Triangle | 14 | orange, teal by Ganyrami, then deep blue | Sea & Islands |
| Sanbi | Endlessfog | 13 | deep blue | Sea & Islands |
| Sanbi | Triangle | 9 | deep blue, by Saltwater | Sea & Islands |
| Sanbi | Tastyleaf | 26 | deep blue, up the east coast | Sea & Islands |
| Triangle (by Sandwich) | Endlessfog | 17 | deep blue, south past Sandwich | Sea & Islands |
| Triangle | Endlessfog | 15 | deep blue | Sea & Islands |
| Tastyleaf | Endlessfog | 21 | deep blue, down the east coast | Sea & Islands |
| Endlessfog | Endlessboil | 2 | deep blue | Sea & Islands |

### Village roads
Roads to the villages, ruled on 2026-12-13 (Triangle to Sandwich, and the boat lanes up the river from Deltacross to Minala and Fork Point, on 2026-12-19; Saltwater to Triangle, the lane from Ganyrami Bay straight across the sea to Sanbi, Sundeath to Midridge, the sea roads from Ganyrami to Cliffbay and on from Cliffbay, and the north coast lane and Ganyrami Bay's road along the south coast, on 2026-12-22). Count the circles as for any road; the village itself isn't counted. To travel the southern road from Triangle, go to Sandwich: players pick where they're going, not the road.

| From | To | Circles | On the map | Encounter table |
|---|---|---|---|---|
| Midridge | Freeish | 5 | white | Freeish Forests |
| Cocona Island | Freeish | 8 | deep blue, then teal up the river | Sea & Islands |
| Sandwich | Endlessfog | 11 | deep blue | Sea & Islands |
| Sandwich | Sanbi | 17 | deep blue | Sea & Islands |
| Sandwich | Triangle | 8 | deep blue | Sea & Islands |
| Deltacross | Minala | 3 | teal, up the river | Lakes & Rivers |
| Minala | Fork Point | 3 | teal, up the river | Lakes & Rivers |
| Fork Point | Forway | 1 | grey | The Plains |
| Saltwater | Triangle | 9 | deep blue | Sea & Islands |
| Ganyrami Bay | Sanbi | 17 | deep blue, straight across the open sea | Sea & Islands |
| Sundeath | Midridge | 8 | yellow | The Desert's Edge |
| Ganyrami | Cliffbay | 1 | deep blue, by sea | Sea & Islands |
| Cliffbay | Deltacross | 6 | deep blue by circle 192, then teal into Deltacross | Sea & Islands |
| Cliffbay | Triangle | 10 | deep blue, by circles 319 and 198 | Sea & Islands |
| Winga Beak | Deltacross | 6 | deep blue, then teal into Deltacross, by circle 192 | Sea & Islands |
| Winga Beak | Northpoint | 8 | deep blue, along the north coast by circle 144 | Sea & Islands |
| Northpoint | Sanbi | 4 | deep blue, along the coast to Sanbi's shore by Saltwater | Sea & Islands |
| Saltwater | Fastwater | 6 | deep blue, along Sanbi's south shore | Sea & Islands |
| Ganyrami Bay | Triangle | 10 | deep blue, along the south coast | Sea & Islands |

### Off the edge of the map
These lanes run off the map toward the lands past its edge: **Newland** in the east, **Whiteland** in the south, **Woodland** in the south-west and **Sunland** in the north-west (the lore map's lands past the edge, where each lane's line says which land it leads to). The count is to the edge; the DM decides how far the rest is.

| From | Heading | Circles to the edge | Leads to | Nature there |
|---|---|---|---|---|
| Tastyleaf | east, toward Newland | 7 | Newland | 3, High |
| Endlessfog | east, toward Newland | 12 | Newland | 3, High |
| Triangle | south, toward Whiteland | 3 | Whiteland | 2, Watch out |
| Freeish | south-west, along the coast, toward Whiteland | 8 | Whiteland | 2, Watch out |
| Sweetlake | west, toward Woodland | 2 | Woodland | 2, Watch out |
| Byblood | south-west, along the lake's south shore, toward Woodland | 10 | Woodland | 2, Watch out |
| Gandew | north-west, toward Sunland | 4 | Sunland | 3, High |

The second lane to **Woodland** leaves from **Byblood**, Sweetlake's village on the shore by circle 216 of the Sweetlake to Blood road: it follows the lake's south shore and runs straight south-west off the map. The two Hifuna roads (from Flatland and from Tastyleaf) end at circles 1 and 3, in Hifuna itself.

**Trips past the edge.** Past the last circle, the road's own danger no longer counts: roll encounters at the **nature** level of the land the lane leads to, as the [encounter range](../D&D%20Campaign/07%20-%20Events%20&%20Encounters.md) says for a circle (the lore map's dialog for each land gives it). **Newland** is 3, High. **Whiteland** is 2, Watch out. **Woodland** is 2, Watch out, and has its own region table there (Woodland). **Sunland** is 3, High: nothing but desert as far as anyone has seen, and very harsh on the body (use the desert rules in [Dangerous Places](../D&D%20Campaign/08%20-%20Dangerous%20Places.md)).

## World maps
The [#HusbandOutWorld repo](https://github.com/Deovandski/HusbandOutWorld/tree/main/Legacy/Behind%20The%20Scenes/Illustrations/World%20Map) has the full-resolution world map (with and without names), the metadata map (populations, altitudes, villages), a Sanbi city map, embassy art, and the global map of the western continent. The metadata map's kilometer labels are canon, but you don't need them at the table.

![](https://raw.githubusercontent.com/Deovandski/HusbandOutWorld/main/Legacy/Behind%20The%20Scenes/WorldMapMD.png)

Map © Deovandski Skibinski Junior · CC-BY-NC-SA-4.0
