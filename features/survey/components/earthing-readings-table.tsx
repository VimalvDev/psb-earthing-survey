"use client";

import { memo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TriangleAlert } from "lucide-react";
import {
  StatusBadge,
  getStatus,
  getPassRange,
  BadgeStatus,
} from "@/components/ui/status-badge";
import { FormSection, CodeTag } from "@/features/survey/components/form-section";

const EARTH_PITS = [
  { epId: "EP-1", label: "Phase/Neutral (P/N)" },
  { epId: "EP-2", label: "Phase/Earth (P/E)" },
  { epId: "EP-3", label: "Earth/Neutral (E/N)" },
  { epId: "EP-4", label: "Lightning Arrester" },
];

const EQUIPMENT_OPTIONS: Record<string, string[]> = {
  WACO: ["KEW 4105A", "4102AH", "4300"],
  FLUKE: ["1625-2 GEO", "1623-2 GEO"],
};

export interface ReadingsData {
  readings: Record<string, string>;
  equipment: { make: string; model: string }[];
}

interface EarthingReadingsTableProps {
  data: ReadingsData;
  onChange: (data: ReadingsData) => void;
  onStatusChange: (statuses: BadgeStatus[]) => void;
}

export const EarthingReadingsTable = memo(function EarthingReadingsTable({
  data,
  onChange,
  onStatusChange,
}: EarthingReadingsTableProps) {
  function handleReadingChange(epId: string, value: string) {
    const newReadings = { ...data.readings, [epId]: value };
    onChange({ ...data, readings: newReadings });
    const statuses = EARTH_PITS.map((ep) =>
      getStatus(newReadings[ep.epId] ?? "", ep.epId),
    );
    onStatusChange(statuses);
  }
  // Same rule as before: keep existing entries (and their model) for makes still
  // selected, add newly selected makes with an empty model
  function handleEquipmentChange(makes: string[]) {
    const kept = data.equipment.filter((eq) => makes.includes(eq.make));
    const added = makes
      .filter((make) => !data.equipment.some((eq) => eq.make === make))
      .map((make) => ({ make, model: "" }));
    onChange({ ...data, equipment: [...kept, ...added] });
  }

  return (
    <FormSection
      title="Earthing readings"
      aside={<span className="text-sm text-muted-foreground">Volts (V)</span>}
    >
      <ul className="flex flex-col">
        {EARTH_PITS.map((pit) => {
          const value = data.readings[pit.epId] ?? "";
          const status = getStatus(value, pit.epId);
          const inputId = `reading-${pit.epId}`;

          return (
            <li
              key={pit.epId}
              className="grid grid-cols-[8rem_1fr] items-center gap-x-4 gap-y-3 border-b border-border py-4 first:pt-0 last:border-b-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_9rem_6rem]"
            >
              <div className="col-span-2 flex min-w-0 items-start gap-3 md:col-span-1">
                <CodeTag className="mt-px shrink-0">{pit.epId}</CodeTag>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <label htmlFor={inputId} className="text-sm font-medium text-foreground">
                    {pit.label}
                  </label>
                  <span className="text-xs text-muted-foreground">
                    Pass range <span className="font-mono tabular-nums">{getPassRange(pit.epId)}</span>
                  </span>
                </div>
              </div>

              <div className="relative">
                <Input
                  id={inputId}
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder="0.0"
                  value={value}
                  onChange={(e) => handleReadingChange(pit.epId, e.target.value)}
                  aria-invalid={status === "Fail" || undefined}
                  className="pr-8 text-right font-mono tabular-nums"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-sm text-muted-foreground"
                >
                  V
                </span>
              </div>

              <StatusBadge status={status} className="justify-self-end" />
            </li>
          );
        })}
      </ul>

      <Separator />

      {/* Test equipment */}
      <div className="flex flex-col gap-2">
        <Label id="equipment-label">Test equipment used</Label>
        <ToggleGroup
          multiple
          aria-labelledby="equipment-label"
          value={data.equipment.map((eq) => eq.make)}
          onValueChange={(makes) => handleEquipmentChange(makes as string[])}
          variant="outline"
          size="lg"
          className="grid w-full grid-cols-2"
        >
          {(["WACO", "FLUKE"] as const).map((make) => (
            <ToggleGroupItem
              key={make}
              value={make}
              className="w-full font-mono tracking-normal aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary"
            >
              {make}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {data.equipment.length === 0 && (
          <p className="flex items-center gap-2 text-sm text-warning">
            <TriangleAlert className="size-4 shrink-0" strokeWidth={1.5} />
            Select at least one instrument used for testing
          </p>
        )}
      </div>
    </FormSection>
  );
})
