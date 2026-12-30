"use client";

import { ArrowRightLeft, ImagePlus, Replace, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/field";
import { addExerciseImage, assignExerciseImage, deleteExerciseImage } from "@/lib/actions/exercises";
import { EXERCISE_BUCKET, POSITION_LABELS } from "@/lib/constants";
import { friendlyError } from "@/lib/errors";
import { exerciseImageUrl } from "@/lib/images";
import { toJpeg } from "@/lib/resize-image";
import { createClient } from "@/lib/supabase/browser";
import type { ExerciseImageRow, ImagePosition } from "@/types";
import { ExerciseImage } from "./exercise-image";

const POSITIONS = Object.keys(POSITION_LABELS) as ImagePosition[];

export function ImageManager({ exerciseId, name, images, exercises }: {
  exerciseId: string; name: string; images: ExerciseImageRow[]; exercises: { id: string; name: string }[];
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<ExerciseImageRow | null>(null);

  async function upload(files: File[], position: ImagePosition, replaceId?: string) {
    setBusy(replaceId ?? position);
    const storage = createClient().storage.from(EXERCISE_BUCKET);
    let saved = 0;
    try {
      for (const file of files) {
        const jpeg = await toJpeg(file);
        const path = `${exerciseId}/${crypto.randomUUID()}.jpg`;
        const { error } = await storage.upload(path, jpeg, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        const result = await addExerciseImage({ exerciseId, path, position, altText: `${name}, ${POSITION_LABELS[position].toLowerCase()} position`, replaceId });
        if (!result.ok) {
          await storage.remove([path]);
          throw new Error(result.error);
        }
        saved++;
      }
      toast.success(saved === 1 ? "Picture saved." : `${saved} pictures saved.`);
    } catch (error) {
      toast.error(friendlyError(error, error instanceof Error ? error.message : undefined));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {POSITIONS.map((position) => {
          const items = images.filter((i) => i.position === position);
          return (
            <section key={position} aria-label={`${POSITION_LABELS[position]} pictures`} className="rounded-card border border-line bg-surface p-3">
              <h3 className="mb-2 px-1 font-semibold">{POSITION_LABELS[position]}</h3>
              <ul className="space-y-3">
                {items.map((image) => (
                  <li key={image.id} className="overflow-hidden rounded-xl border border-line">
                    <ExerciseImage src={exerciseImageUrl(image.storage_path)} alt={image.alt_text || name} className="w-full" />
                    <div className="flex justify-around bg-raised">
                      <FilePicker label="Replace picture" loading={busy === image.id} disabled={busy !== null} onPick={(files) => upload(files.slice(0, 1), position, image.id)}><Replace /></FilePicker>
                      <Button variant="ghost" size="icon" aria-label="Move picture" title="Move picture" onClick={() => setAssigning(image)}><ArrowRightLeft /></Button>
                      <ConfirmButton variant="ghost" size="icon" aria-label="Delete picture" title="Delete this picture?" description="It will be removed for everyone. This can't be undone."
                        confirmLabel="Delete" success="Picture deleted." action={() => deleteExerciseImage(image.id)}><Trash2 /></ConfirmButton>
                    </div>
                  </li>
                ))}
              </ul>
              <FilePicker wide multiple label={`Add ${POSITION_LABELS[position].toLowerCase()} picture`} loading={busy === position} disabled={busy !== null} onPick={(files) => upload(files, position)}>
                <ImagePlus aria-hidden /> {items.length ? "Add another" : "Upload"}
              </FilePicker>
            </section>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted">Pictures are shrunk and saved as JPEG automatically. Only upload pictures you took or have permission to use.</p>
      <AssignDialog key={assigning?.id} image={assigning} exerciseId={exerciseId} exercises={exercises} onClose={() => setAssigning(null)} />
    </>
  );
}

function FilePicker({ label, children, onPick, wide, multiple, loading, disabled }: {
  label: string; children: ReactNode; onPick: (files: File[]) => void; wide?: boolean; multiple?: boolean; loading: boolean; disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple={multiple} hidden aria-label={label}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onPick(files);
        }} />
      <Button variant={wide ? "secondary" : "ghost"} size={wide ? "md" : "icon"} className={wide ? "mt-3 w-full" : undefined}
        aria-label={label} title={label} loading={loading} disabled={disabled} onClick={() => input.current?.click()}>
        {loading && !wide ? null : children}
      </Button>
    </>
  );
}

function AssignDialog({ image, exerciseId, exercises, onClose }: {
  image: ExerciseImageRow | null; exerciseId: string; exercises: { id: string; name: string }[]; onClose: () => void;
}) {
  const [position, setPosition] = useState<ImagePosition>(image?.position ?? "start");
  const [target, setTarget] = useState(exerciseId);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const result = await assignExerciseImage(image!.id, { position, exercise_id: target });
      if (!result.ok) return void toast.error(result.error);
      toast.success("Picture moved.");
      onClose();
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={image !== null} onOpenChange={(open) => !open && onClose()} title="Move picture">
      <div className="space-y-4">
        <Field label="Exercise">
          <Select value={target} onChange={(e) => setTarget(e.target.value)}>
            {exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </Field>
        <Field label="Shows the">
          <Select value={position} onChange={(e) => setPosition(e.target.value as ImagePosition)}>
            {POSITIONS.map((p) => <option key={p} value={p}>{POSITION_LABELS[p]}</option>)}
          </Select>
        </Field>
        <Button className="w-full" loading={saving} onClick={save}>Move picture</Button>
      </div>
    </Dialog>
  );
}
