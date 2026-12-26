import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { useI18n } from "@/hooks/useI18n";
import { PRICE_ROLES, type PriceRole } from "@/lib/menu";

interface RoleMenuProps {
  role: PriceRole;
  onChange(role: PriceRole): void;
}

/** Which price every dish shows: student, staff or guest. Sits in the summary line as quiet text. */
export function RoleMenu({ role, onChange }: RoleMenuProps) {
  const { t } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="group relative inline-flex items-center gap-1 text-left text-sm font-medium after:absolute after:-inset-x-2 after:-inset-y-3 hover:underline">
        {t.rolePrices[role]} {t.inChf}
        <ChevronDown className="h-3.5 w-3.5 opacity-60 transition-transform [transition-duration:var(--dur-medium)] ease-out group-data-[state=open]:rotate-180" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        <DropdownMenuRadioGroup value={role} onValueChange={(value) => onChange(value as PriceRole)}>
          {PRICE_ROLES.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {t.rolePrices[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
