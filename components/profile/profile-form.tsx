"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { updateProfile } from "@/lib/actions/profile";
import { REST_OPTIONS } from "@/lib/constants";
import { friendlyError } from "@/lib/errors";
import type { WeightUnit } from "@/types";

export function ProfileForm({ name, unit, rest }: { name: string; unit: WeightUnit; rest: number }) {
  const [form, setForm] = useState({ display_name: name, weight_unit: unit, default_rest_seconds: rest });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      setError(null);
      try {
        const result = await updateProfile(form);
        if (result.ok) toast.success("Settings saved.");
        else setError(result.error);
      } catch (e) {
        setError(friendlyError(e));
      }
    });
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Name"><Input value={form.display_name} required maxLength={40} autoComplete="name" onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Weights in">
          <Select value={form.weight_unit} onChange={(e) => setForm({ ...form, weight_unit: e.target.value as WeightUnit })}>
            <option value="kg">Kilograms (kg)</option><option value="lb">Pounds (lb)</option>
          </Select>
        </Field>
        <Field label="Usual rest timer" hint="Used when an exercise has no rest time of its own.">
          <Select value={form.default_rest_seconds} onChange={(e) => setForm({ ...form, default_rest_seconds: Number(e.target.value) })}>
            {REST_OPTIONS.map((s) => <option key={s} value={s}>{s} seconds</option>)}
          </Select>
        </Field>
      </div>
      <FormError>{error}</FormError>
      <Button type="submit" loading={pending}>Save settings</Button>
    </form>
  );
}
