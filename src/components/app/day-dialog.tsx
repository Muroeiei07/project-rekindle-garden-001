import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DayEditor } from "@/components/app/day-editor";
import { formatThaiDate } from "@/lib/dates";
import type { TrackerData } from "@/hooks/use-tracker-data";

export function DayDialog({ data, date, onClose }: { data: TrackerData; date: string | null; onClose: () => void }) {
  useLanguage();
  return (
    <Dialog open={!!date} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{date ? formatThaiDate(date, { weekday: true }) : ""}</DialogTitle>
          <DialogDescription>{tr("ดูและแก้ไขกิจวัตรของวันนี้ การเปลี่ยนแปลงจะอัปเดตสถิติทันที", [])}</DialogDescription>
        </DialogHeader>
        {date && (date > data.today ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{tr("ยังไม่ถึงวันนี้ จึงยังบันทึกไม่ได้", [])}</p>
        ) : (
          <DayEditor data={data} date={date} compact />
        ))}
      </DialogContent>
    </Dialog>
  );
}
