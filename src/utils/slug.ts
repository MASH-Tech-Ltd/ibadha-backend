import slugify from "slugify";
import type { Model, Schema, UpdateQuery } from "mongoose";

/** URL-safe slug: lowercase ASCII letters, digits and single hyphens. */
export const toSlug = (text: string): string =>
  slugify(text, { lower: true, strict: true, trim: true })
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100)
    .replace(/-$/, "");

/**
 * A slug for `source` that no other document of `model` uses: `name`,
 * then `name-2`, `name-3`, … `fallback` is used when `source` has nothing
 * slugify can keep (e.g. only symbols).
 */
export const uniqueSlug = async (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: Model<any>,
  source: string,
  fallback: string,
  excludeId?: unknown,
): Promise<string> => {
  const base = toSlug(source) || fallback;
  const taken = async (slug: string) =>
    Boolean(
      await model.exists(
        excludeId ? { slug, _id: { $ne: excludeId } } : { slug },
      ),
    );

  if (!(await taken(base))) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base}-${n}`;
    if (!(await taken(candidate))) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
};

/** True for a MongoDB duplicate-key error on the `slug` index. */
export const isSlugDuplicateError = (err: unknown): boolean => {
  const e = err as { code?: number; keyPattern?: Record<string, unknown> };
  return e?.code === 11000 && Boolean(e.keyPattern && "slug" in e.keyPattern);
};

/**
 * Mongoose plugin: runs every `slug` through slugify in pre middleware.
 *
 * - `pre("validate")` (create / save): a given slug is normalised; a missing
 *   one is generated from `source` (default `name`) and made unique.
 * - `pre("findOneAndUpdate" | "updateOne")`: a slug being set is normalised;
 *   one that normalises to nothing is dropped so the old slug stays.
 *   Renaming never changes the slug, so existing links keep working.
 *
 * A slug clash still fails on the unique index; callers map
 * [isSlugDuplicateError] to 409.
 */
export const slugPlugin = (
  schema: Schema,
  options: { source?: string; fallback: string },
): void => {
  const source = options.source ?? "name";

  schema.pre("validate", async function () {
    const current = this.get("slug") as string | undefined;
    if (current && (this.isNew || this.isModified("slug"))) {
      this.set("slug", toSlug(current));
    }
    if (!this.get("slug")) {
      const model = this.constructor as Model<unknown>;
      this.set(
        "slug",
        await uniqueSlug(
          model,
          String(this.get(source) ?? ""),
          options.fallback,
          this._id,
        ),
      );
    }
  });

  const normaliseUpdate = function (this: {
    getUpdate(): UpdateQuery<unknown> | null;
  }) {
    const update = this.getUpdate();
    if (!update || Array.isArray(update)) return;
    for (const target of [update, update.$set] as Record<string, unknown>[]) {
      if (!target || typeof target.slug !== "string") continue;
      const slug = toSlug(target.slug);
      if (slug) target.slug = slug;
      else delete target.slug;
    }
  };
  schema.pre("findOneAndUpdate", normaliseUpdate);
  schema.pre("updateOne", normaliseUpdate);
};
