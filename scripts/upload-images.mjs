// Adds the starter pictures to every exercise that has none yet, as JPEG files
// in Supabase Storage. Pictures you uploaded yourself are never touched.
// Run with: npm run images
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { exercises, slugify } from "./data/exercises.mjs";
import { connect, must } from "./lib.mjs";

const BUCKET = "exercise-images";
const pictures = join(dirname(createRequire(import.meta.url).resolve("@repdb/exercises/package.json")), "images", "flat");

function filesFor({ image, swap }) {
  const file = (kind) => join(pictures, `${image}-${kind}.webp`);
  if (existsSync(file("main"))) return [{ position: "movement", file: file("main") }];
  const pair = [
    { position: swap ? "movement" : "start", file: file("start") },
    { position: swap ? "start" : "movement", file: file("peak") },
  ];
  return pair.filter((p) => existsSync(p.file));
}

export async function uploadImages(supabase) {
  const rows = must(await supabase.from("exercises").select("id, slug, name, exercise_images(id)"), "Reading the exercises");
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const todo = exercises.filter((e) => bySlug.get(slugify(e.name))?.exercise_images.length === 0);
  if (!todo.length) return console.log("✓ Every starter exercise already has pictures.");

  let done = 0;
  const addPictures = async (exercise) => {
    const row = bySlug.get(slugify(exercise.name));
    const images = [];
    for (const [sort_order, { position, file }] of filesFor(exercise).entries()) {
      const jpeg = await sharp(file).flatten({ background: "#dff3fc" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      const storage_path = `${row.id}/starter-${position}.jpg`;
      must(
        await supabase.storage.from(BUCKET).upload(storage_path, jpeg, {
          contentType: "image/jpeg", cacheControl: "31536000", upsert: true,
        }),
        `Uploading a picture for ${row.name}`,
      );
      images.push({ exercise_id: row.id, storage_path, position, sort_order, alt_text: `${row.name}, ${position} position` });
    }
    must(await supabase.from("exercise_images").insert(images), `Saving the pictures of ${row.name}`);
    process.stdout.write(`\rAdding exercise pictures: ${++done} of ${todo.length}`);
  };

  // Four at a time is quick without tripping rate limits.
  const queue = [...todo];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) await addPictures(queue.shift());
  }));
  console.log("\n✓ Exercise pictures added.");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await uploadImages(connect());
