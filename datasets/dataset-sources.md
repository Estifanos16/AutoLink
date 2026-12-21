# Dataset Sources, Licenses & Attribution

This document records the provenance of every dataset file in this directory and
the recommended external sources for expanding the catalog.

## Files in this directory

| File | Entity type | Origin | License | Notes |
|---|---|---|---|---|
| `vehicle-brands.csv` | vehicle-brands | Curated by AutoLink | Project content | Major global manufacturers; verify against manufacturer sites before expanding. |
| `vehicle-models.csv` | vehicle-models | Curated by AutoLink | Project content | Well-known nameplates only; descriptions are brief and factual. |
| `vehicle-generations.csv` | vehicle-generations | Curated by AutoLink | Project content | Generation names/chassis codes are widely documented; **review each row** before publishing. Some markets differ. |
| `vehicle-configurations.csv` | vehicle-configurations | Curated by AutoLink | Project content | Engine family names and displacements only; horsepower/torque left blank where not verified. **Do not add performance figures without a source.** |
| `systems.csv` | systems | Curated by AutoLink | Project content | Standard automotive taxonomy; generic and low-risk. |
| `components.csv` | components | Curated by AutoLink | Project content | Generic component descriptions; locations are typical and vary by vehicle. |
| `procedures.csv` | procedures | Curated by AutoLink | Project content | General maintenance guidance. **Intervals intentionally blank** — they must be taken from the vehicle-specific owner's manual. Imported records are created **unpublished** and must be reviewed before publishing. |
| `problems.csv` | problems | Curated by AutoLink | Project content | Generic symptom/cause/diagnostic guidance. Imported records are created **unpublished**. Vehicle links shown are examples — expand after review. |
| `media.template.csv` | media | Template only | n/a | No media rows shipped — see licensing notes below. |
| `guides.template.csv` | guides | Template only | n/a | No guide rows shipped — write guides as reviewed editorial content. |

## External data sources (not yet imported)

| Source | Data | License | Notes |
|---|---|---|---|
| **NHTSA vPIC** (vpic.nhtsa.dot.gov) | Makes, models, model years, body styles | US Government work — public domain | Best legal bulk source for US-market vehicle catalog. API + downloadable files. Map `Make`→brand, `Model`→model. Does not include generations/engines. |
| **Wikidata** (wikidata.org) | Vehicle entities, model codes, production dates | CC0 | Good for generation names and chassis codes; requires SPARQL queries. |
| **Wikipedia / manufacturer sites** | Generation names, engine specs | Facts not copyrightable; text is CC BY-SA / proprietary | Use only to *verify* facts; do not copy prose into `content` fields. Record the URL in `source`. |
| **Wikimedia Commons** | Diagrams, images | Per-file licenses (CC BY, CC BY-SA, public domain) | Only import files whose license permits reuse; record `license` and `attribution` per row. |
| **Owner's manuals / service manuals** | Maintenance intervals, procedures, torque specs | Copyrighted by manufacturers | **Do not bulk-copy.** Summarize facts and cite the manual; verify per vehicle. |

## Rules for contributors

1. Every record must have an accurate `source` value.
2. Never invent specifications, intervals, or diagnostic steps — leave fields blank
   rather than guessing.
3. Educational content (procedures, problems, guides) is imported **unpublished**
   and requires admin review before drivers can see it.
4. Media must be externally hosted URLs with a recorded license and attribution.
   No copyrighted images, diagrams or video without written permission.
5. Record every import in the Admin dashboard so license and batch history are
   auditable.
