import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCsvLine, parseWorldImport } from "../world-import-parser.ts";
import { extractTagsFromProse, syncProseAfterFix } from "../prose-extract.ts";

describe("RFC 4180 CSV line parser", () => {
  it("handles quoted fields with embedded commas and escaped double quotes", () => {
    const cols = parseCsvLine(
      '"Vance, Elara","Vanguard Commander, ""Iron"" 1st Watch",370,402,'
    );
    assert.deepEqual(cols, [
      "Vance, Elara",
      'Vanguard Commander, "Iron" 1st Watch',
      "370",
      "402",
      "",
    ]);
  });
});

describe("World Bible CSV import parser (messy real-world inputs)", () => {
  it("parses characters CSV with quoted commas, CRLF, blank lines, BOM, and alternate header casing", () => {
    const messyCsv = [
      "\uFEFFName, Role , Birth-Year , Death Year , Vow Forbids , Notes",
      "",
      '"Solis, Varyn","High Commander, Northern Reach",355,402,,"Fell at the Siege of Khazara, Year 402"',
      "   ",
      'Elder Mira, "Archivist, Sanctum of Bells" , Year 340 , , ARTILLERY , "Swore the Bloodless Oath"',
      ",Missing Name Should Be Skipped,,,",
    ].join("\r\n");

    const rows = parseWorldImport("characters", messyCsv);
    assert.equal(rows.length, 2);

    assert.equal(rows[0].name, "Solis, Varyn");
    assert.equal(rows[0].title, "High Commander, Northern Reach");
    assert.equal(rows[0].birth_year, 355);
    assert.equal(rows[0].death_year, 402);
    assert.equal(rows[0].status, "Deceased");
    assert.equal(rows[0].vow_forbids, null);
    assert.equal(rows[0].bio, "Fell at the Siege of Khazara, Year 402");
    assert.equal(rows[0].is_published, false);

    assert.equal(rows[1].name, "Elder Mira");
    assert.equal(rows[1].birth_year, 340);
    assert.equal(rows[1].death_year, null);
    assert.equal(rows[1].status, "Alive");
    assert.equal(rows[1].vow_forbids, "artillery");
  });

  it("parses locations CSV with missing optional columns and quoted descriptions", () => {
    const csv = `LOCATION,Region,Founded Year,Destroyed Year,Description
"Khazara, the Sunken Spire",Eastern Wastes,180,402,"Razed in a single night, leaving glass craters."
Glasshaven Port,West Coast,310,,`;

    const rows = parseWorldImport("locations", csv);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].name, "Khazara, the Sunken Spire");
    assert.equal(rows[0].status, "Ruined");
    assert.equal(rows[0].founded_year, 180);
    assert.equal(rows[0].destroyed_year, 402);
    assert.equal(rows[1].name, "Glasshaven Port");
    assert.equal(rows[1].status, "Active");
    assert.equal(rows[1].destroyed_year, null);
  });

  it("parses events CSV with missing year fallback and quoted summary", () => {
    const csv = `Title,Year,Category,Summary
"Treaty of Ashfield, Part II",398,Diplomatic,"Signed by three houses, ratified at dawn."
Undated Prologue,,Historical,`;

    const rows = parseWorldImport("events", csv);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].title, "Treaty of Ashfield, Part II");
    assert.equal(rows[0].year, 398);
    assert.equal(rows[0].summary, "Signed by three houses, ratified at dawn.");
    assert.equal(rows[1].title, "Undated Prologue");
    assert.equal(rows[1].year, 400);
    assert.equal(rows[1].summary, "Undated Prologue");
  });
});

describe("World Bible Markdown bullet import parser", () => {
  it("parses Markdown bullets for Characters, Locations, and Events", () => {
    const charMd = `- Captain Elara Vance (Born 370, Died 402) — Vanguard Commander
* Brother Sorin (Born 365, forbids #combat) — Keeper of the Bell Archive`;
    const chars = parseWorldImport("characters", charMd);
    assert.equal(chars.length, 2);
    assert.equal(chars[0].name, "Captain Elara Vance");
    assert.equal(chars[0].birth_year, 370);
    assert.equal(chars[0].death_year, 402);
    assert.equal(chars[0].status, "Deceased");
    assert.equal(chars[1].name, "Brother Sorin");
    assert.equal(chars[1].vow_forbids, "combat");

    const locMd = `- Redwatch Keep (Founded 240, Razed 402) — Northern ridge fortress
- Glasshaven Port (Founded 310) — Busy western harbor`;
    const locs = parseWorldImport("locations", locMd);
    assert.equal(locs.length, 2);
    assert.equal(locs[0].name, "Redwatch Keep");
    assert.equal(locs[0].founded_year, 240);
    assert.equal(locs[0].destroyed_year, 402);
    assert.equal(locs[0].status, "Ruined");
    assert.equal(locs[1].status, "Active");

    const evMd = `- Treaty of Glasshaven (Year 395) — Northern lords ratify the salt accord`;
    const events = parseWorldImport("events", evMd);
    assert.equal(events.length, 1);
    assert.equal(events[0].title, "Treaty of Glasshaven");
    assert.equal(events[0].year, 395);
    assert.equal(events[0].summary, "Northern lords ratify the salt accord");
  });
});

describe("Prose front-door sync after 1-click fixes", () => {
  it("updates year and removes artillery phrasing so recompiling does not reintroduce fixed bugs", () => {
    const original =
      "In Year 405, Lord Varyn Solis leads the artillery siege of Ashfield while Elder Mira directs the cannons.";
    const yearSynced = syncProseAfterFix(original, {
      eraLabel: "Year",
      newYear: 401,
    });
    assert.match(yearSynced, /Year 401/);
    assert.doesNotMatch(yearSynced, /Year 405/);

    const tagSynced = syncProseAfterFix(yearSynced, {
      removedTag: "artillery",
    });
    assert.equal(extractTagsFromProse(tagSynced).includes("artillery"), false);
  });
});

import { syncTitleYear } from "../event-title.ts";

describe("syncTitleYear keeps draft titles in sync after a year fix", () => {
  it("rewrites (AS 405) to (AS 401) in prose-compiled draft titles", () => {
    assert.equal(
      syncTitleYear("Draft: Battle Scene at Ashfield Basin (AS 405)", 405, 401, "AS"),
      "Draft: Battle Scene at Ashfield Basin (AS 401)"
    );
  });

  it("rewrites (Year 405) and bare (405) parenthetical tags", () => {
    assert.equal(syncTitleYear("Draft: Extracted Scene (Year 405)", 405, 401), "Draft: Extracted Scene (Year 401)");
    assert.equal(syncTitleYear("Draft: Extracted Scene (405)", 405, 401), "Draft: Extracted Scene (401)");
  });

  it("rewrites a year tag after an era label or 'Year' outside parentheses", () => {
    assert.equal(syncTitleYear("Ashfield Siege AS 405", 405, 401, "AS"), "Ashfield Siege AS 401");
    assert.equal(syncTitleYear("Ashfield Siege Year 405", 405, 401), "Ashfield Siege Year 401");
    assert.equal(syncTitleYear("Fall of the Reach, Third Age 405", 405, 401, "Third Age"), "Fall of the Reach, Third Age 401");
  });

  it("leaves titles without a matching year tag, other numbers, and unchanged years alone", () => {
    assert.equal(syncTitleYear("Draft: The Battle of Ashfield", 405, 401, "AS"), "Draft: The Battle of Ashfield");
    assert.equal(syncTitleYear("Chapter 405", 405, 401, "AS"), "Chapter 405");
    assert.equal(syncTitleYear("Draft (AS 4050)", 405, 401, "AS"), "Draft (AS 4050)");
    assert.equal(syncTitleYear("Draft (AS 406)", 405, 401, "AS"), "Draft (AS 406)");
    assert.equal(syncTitleYear("Draft (AS 405)", 405, 405, "AS"), "Draft (AS 405)");
    assert.equal(syncTitleYear(null, 405, 401), "");
  });
});
