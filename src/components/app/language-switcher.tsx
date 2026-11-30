import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LANGUAGES, setLanguage, translate as tr, useLanguage, validLanguage } from "@/i18n";

export function LanguageSwitcher() {
  const language = useLanguage();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={tr("ภาษา")} title={tr("ภาษา")} className="gap-1.5">
          <Globe className="size-4" /><span className="text-xs">{language.toUpperCase()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuRadioGroup value={language} onValueChange={(value) => { if (validLanguage(value)) setLanguage(value); }}>
          {LANGUAGES.map((item) => <DropdownMenuRadioItem key={item.code} value={item.code} lang={item.code}>{item.name}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}