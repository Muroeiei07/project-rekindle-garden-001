import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { selectionState, toggleAll, toggleItem } from "@/lib/selection";
import { weekdayNames } from "@/lib/dates";

const DAYS = [1, 2, 3, 4, 5, 6, 0];
export function WeekdayPicker({ value, onChange, id }: { value: number[]; onChange: (days: number[]) => void; id: string }) {
  useLanguage();
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Checkbox id={`${id}-all`} checked={selectionState(DAYS, value)} onCheckedChange={() => onChange(toggleAll(DAYS, value))} />
        <Label htmlFor={`${id}-all`}>{tr("เลือกทุกวัน", [])}</Label>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {DAYS.map((day) => <Button key={day} type="button" variant={value.includes(day) ? "default" : "outline"} className="h-10 min-w-0 px-0.5 text-xs" aria-label={weekdayNames()[day]} aria-pressed={value.includes(day)} onClick={() => onChange(toggleItem(value, day))}>{weekdayNames(true)[day]}</Button>)}
      </div>
    </div>
  );
}