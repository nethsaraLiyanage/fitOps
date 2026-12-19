import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dumbbell, Package, Search, User } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useMembersQuery } from "@/components/members/use-members";
import { useEquipmentQuery } from "@/components/equipment/use-equipment";
import { useInventoryQuery } from "@/components/inventory/use-inventory";
import { navItems } from "./nav-items";

/** Results per group, so a short query doesn't dump the whole member list. */
const MAX_PER_GROUP = 6;

/**
 * The header search: members, equipment, stock items and pages, opened from the search field or Ctrl/⌘+K.
 * It used to be an input wired to nothing. Filters the lists the pages already cache, which is plenty for one gym.
 */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  // Only loaded once the palette is opened; on most pages they're already cached anyway.
  const { data: members = [] } = useMembersQuery({ enabled: open });
  const { data: equipment = [] } = useEquipmentQuery({ enabled: open });
  const { data: inventory = [] } = useInventoryQuery({ enabled: open });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((wasOpen) => !wasOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  const term = query.trim().toLowerCase();
  const matches = (...fields: (string | null | undefined)[]) => fields.some((f) => f?.toLowerCase().includes(term));
  const memberHits = term ? members.filter((m) => matches(m.name, m.email, m.nic, m.membershipId, m.phone)).slice(0, MAX_PER_GROUP) : [];
  const equipmentHits = term ? equipment.filter((e) => matches(e.name, e.category)).slice(0, MAX_PER_GROUP) : [];
  const inventoryHits = term ? inventory.filter((i) => matches(i.name, i.category, i.supplier)).slice(0, MAX_PER_GROUP) : [];
  const pageHits = navItems.filter((item) => !term || item.title.toLowerCase().includes(term));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden md:flex max-w-sm flex-1 items-center gap-2 h-10 rounded-md border border-border bg-secondary px-3 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search className="h-4 w-4" aria-hidden />
        <span className="flex-1 text-left">Search members, equipment…</span>
        <kbd className="rounded border border-border px-1.5 text-[11px] font-mono">Ctrl K</kbd>
      </button>
      <button
        type="button"
        aria-label="Search"
        onClick={() => setOpen(true)}
        className="md:hidden text-muted-foreground hover:text-foreground"
      >
        <Search className="h-5 w-5" />
      </button>

      {/* Filtering is done here (by name, email, NIC, ID…), so cmdk's own fuzzy filter is off. */}
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search members, equipment, stock, pages…" value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>Nothing matches “{query}”.</CommandEmpty>
          {memberHits.length > 0 && (
            <CommandGroup heading="Members">
              {memberHits.map((m) => (
                <CommandItem key={m.id} value={`member-${m.id}`} onSelect={() => go(`/members?member=${m.membershipId}`)}>
                  <User className="mr-2" aria-hidden />
                  <span className="flex-1">{m.name}</span>
                  <span className="text-xs font-mono text-muted-foreground">{m.membershipId}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {equipmentHits.length > 0 && (
            <CommandGroup heading="Equipment">
              {equipmentHits.map((e) => (
                <CommandItem key={e.id} value={`equipment-${e.id}`} onSelect={() => go(`/equipment?id=${e.id}`)}>
                  <Dumbbell className="mr-2" aria-hidden />
                  <span className="flex-1">{e.name}</span>
                  <span className="text-xs text-muted-foreground">{e.category}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {inventoryHits.length > 0 && (
            <CommandGroup heading="Inventory">
              {inventoryHits.map((i) => (
                <CommandItem key={i.id} value={`inventory-${i.id}`} onSelect={() => go(`/inventory?id=${i.id}`)}>
                  <Package className="mr-2" aria-hidden />
                  <span className="flex-1">{i.name}</span>
                  <span className="text-xs text-muted-foreground">{i.stock} in stock</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {pageHits.length > 0 && (
            <CommandGroup heading="Pages">
              {pageHits.map((item) => (
                <CommandItem key={item.url} value={`page-${item.url}`} onSelect={() => go(item.url)}>
                  <item.icon className="mr-2" aria-hidden />
                  {item.title}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
