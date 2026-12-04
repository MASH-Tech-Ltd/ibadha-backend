import { test } from "node:test";
import assert from "node:assert/strict";
import { toSlug } from "../utils/slug";

test("toSlug makes URL-safe lowercase slugs", () => {
  assert.equal(toSlug("Sahih al-Bukhari"), "sahih-al-bukhari");
  assert.equal(toSlug("  Sunan an-Nasa'i  "), "sunan-an-nasai");
  assert.equal(toSlug("Jami' at-Tirmidhi!!"), "jami-at-tirmidhi");
  assert.equal(toSlug("Mishary Rashid Al-Afasy"), "mishary-rashid-al-afasy");
  assert.equal(toSlug("a -- b"), "a-b");
  // Arabic is transliterated, so Arabic-only names still get a slug.
  assert.match(toSlug("صحيح البخاري"), /^[a-z0-9]+(-[a-z0-9]+)*$/);
  // Nothing slugify can keep: empty, so the plugin uses its fallback.
  assert.equal(toSlug("!!! ***"), "");
});

test("slugPlugin pre-validate middleware fills and normalises slug", async () => {
  const { default: mongoose, Schema } = await import("mongoose");
  const { slugPlugin } = await import("../utils/slug");
  const schema = new Schema({
    name: { type: String, required: true },
    slug: { type: String, required: true },
  });
  schema.plugin(slugPlugin, { fallback: "item" });
  const Item = mongoose.model("SlugPluginTestItem", schema);

  // Pretend "sahih-muslim" is already used by another document.
  const used = new Set(["sahih-muslim"]);
  (Item as unknown as { exists: unknown }).exists = async (q: { slug: string }) =>
    used.has(q.slug) ? { _id: "x" } : null;

  const auto = new Item({ name: "Sahih al-Bukhari" });
  await auto.validate();
  assert.equal(auto.get("slug"), "sahih-al-bukhari");

  const clash = new Item({ name: "Sahih Muslim" });
  await clash.validate();
  assert.equal(clash.get("slug"), "sahih-muslim-2");

  const given = new Item({ name: "Anything", slug: "  My Custom Slug!! " });
  await given.validate();
  assert.equal(given.get("slug"), "my-custom-slug");

  const symbols = new Item({ name: "***" });
  await symbols.validate();
  assert.equal(symbols.get("slug"), "item");
});
