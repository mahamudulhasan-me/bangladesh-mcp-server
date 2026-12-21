import assert from "node:assert/strict";
import test from "node:test";
import {
  childrenOf,
  cityCorporations,
  districts,
  divisions,
  emergencyNumbers,
  findPlace,
  gaibandhaUpazilas,
  parseBundledData,
  placeSchema,
  places,
  searchAddress,
  upazilas,
} from "../dist/data.js";

test("bundled dataset counts and uniqueness", () => {
  assert.equal(divisions.length, 8);
  assert.equal(districts.length, 64);
  assert.equal(upazilas.length, 495);
  assert.equal(cityCorporations.length, 12);
  assert.equal(places.length, 579);
  assert.equal(gaibandhaUpazilas.length, 7);
  for (const field of ["id", "pcode", "path"]) {
    assert.equal(new Set(places.map((place) => place[field])).size, places.length, field);
  }
});

test("parseBundledData fails fast with the filename", () => {
  assert.throws(
    () => parseBundledData("divisions.json", "{not json", placeSchema.array()),
    /Invalid bundled data in data\/divisions\.json: not valid JSON/,
  );
  assert.throws(
    () => parseBundledData("divisions.json", JSON.stringify([{ id: 1 }]), placeSchema.array()),
    /Invalid bundled data in data\/divisions\.json:/,
  );
  const [first] = parseBundledData(
    "divisions.json",
    JSON.stringify([divisions[0]]),
    placeSchema.array(),
  );
  assert.equal(first.path, divisions[0].path);
});

test("findPlace is exact-only and never guesses", () => {
  assert.equal(findPlace("rangpur/gaibandha/gobindaganj")?.name_en, "Gobindaganj");
  assert.equal(findPlace("গোবিন্দগঞ্জ")?.path, "rangpur/gaibandha/gobindaganj");
  assert.equal(findPlace("Gaibandha")?.type, "district");
  assert.equal(findPlace("BD5532")?.name_en, "Gaibandha");
  // Same name at two levels: higher level wins, path disambiguates.
  assert.equal(findPlace("Dhaka")?.type, "division");
  assert.equal(findPlace("dhaka/dhaka")?.type, "district");
  // Old spelling alias is an exact alias, not a fuzzy guess.
  assert.equal(findPlace("Chittagong")?.name_en, "Chattogram");
  // Partial and misspelled identifiers must not return a neighbour.
  assert.equal(findPlace("Gobind"), undefined);
  assert.equal(findPlace("Gobindaganjj"), undefined);
  assert.equal(findPlace("gaibandh"), undefined);
  assert.equal(findPlace("zzzz-not-a-place"), undefined);
});

test("searchAddress stays the fuzzy ranked path", () => {
  assert.equal(searchAddress("Gobind")[0]?.name_en, "Gobindaganj");
  assert.equal(searchAddress("গোবিন্দগঞ্জ")[0]?.path, "rangpur/gaibandha/gobindaganj");
  assert.equal(searchAddress("Chittagong", 10, "division")[0]?.name_en, "Chattogram");
  assert.equal(searchAddress("a", 2).length, 2);
  assert.ok(searchAddress("gaibandha", 50, "district").every((place) => place.type === "district"));
  assert.deepEqual(searchAddress("zzzz-not-a-place"), []);
});

test("childrenOf resolves exact parents only", () => {
  const gaibandha = childrenOf("Gaibandha");
  assert.equal(gaibandha.children.length, 7);
  assert.ok(gaibandha.children.every((child) => child.type === "upazila"));
  const rangpur = childrenOf("Rangpur");
  assert.deepEqual(
    rangpur.children.map((child) => child.name_en),
    [
      "Dinajpur",
      "Gaibandha",
      "Kurigram",
      "Lalmonirhat",
      "Nilphamari",
      "Panchagarh",
      "Rangpur",
      "Thakurgaon",
    ],
  );
  assert.deepEqual(childrenOf("Gobind"), { children: [] });
  assert.deepEqual(childrenOf("rangpur/gaibandha/gobindaganj").children, []);
});

test("emergency numbers are complete and categorized", () => {
  assert.deepEqual(
    emergencyNumbers.map((entry) => entry.number),
    ["999", "102", "16263", "109", "1098", "333"],
  );
  const byCategory = (category) =>
    emergencyNumbers.filter((entry) => entry.category === category).map((entry) => entry.number);
  assert.deepEqual(byCategory("emergency"), ["999"]);
  assert.deepEqual(byCategory("fire"), ["102"]);
  assert.deepEqual(byCategory("health"), ["16263"]);
  assert.deepEqual(byCategory("women_children"), ["109", "1098"]);
  assert.deepEqual(byCategory("government"), ["333"]);
});
