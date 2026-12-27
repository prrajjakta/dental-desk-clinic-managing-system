import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useClinic } from "@/hooks/use-clinic";
import { patientsLiteQuery } from "@/lib/db";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PatientPicker({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (patientId: string) => void;
  disabled?: boolean | undefined;
}) {
  const { clinic } = useClinic();
  const [open, setOpen] = useState(false);
  const patients = useQuery(patientsLiteQuery(clinic.id));
  const selected = patients.data?.find((p) => p.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Patient"
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected
              ? selected.full_name
              : patients.isPending
                ? "Loading patients…"
                : "Select a patient"}
          </span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Search by name or phone…" />
          <CommandList>
            <CommandEmpty>
              {patients.isError ? "Couldn't load patients." : "No patient found."}
            </CommandEmpty>
            <CommandGroup>
              {(patients.data ?? []).map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.full_name} ${p.phone}`}
                  onSelect={() => {
                    onChange(p.id);
                    setOpen(false);
                  }}
                >
                  <Check className={cn(p.id === value ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">{p.full_name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {formatPhone(p.phone)}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
