import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarFooter,
} from "./ui/sidebar";
import { Switch } from "./ui/switch";
import { Label } from "./ui/label";
import { Slider } from "./ui/slider";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import {
  SlidersHorizontal,
  Radio,
  Cpu,
  Clock4,
  Trophy,
  Flag,
  Zap,
  Users2,
  Network,
  Layers3,
  Globe,
  Type,
} from "lucide-react";

interface FiltersState {
  use3D: boolean;
  useImages: boolean;
  showAllNames: boolean;
  activeTypes: string[];
  activeEdgeTypes: string[];
  minRaces: number[];
  allDrivers: boolean;
  onlyChampions: boolean;
  onlyRaceWinners: boolean;
  onlyPoleSitters: boolean;
  hideOrphans: boolean;
}

interface SettersState {
  setUse3D: (v: boolean) => void;
  setUseImages: (v: boolean) => void;
  setShowAllNames: (v: boolean) => void;
  setActiveTypes: (v: string[]) => void;
  setActiveEdgeTypes: (v: string[]) => void;
  setMinRaces: (v: number[]) => void;
  setAllDrivers: (v: boolean) => void;
  setOnlyChampions: (v: boolean) => void;
  setOnlyRaceWinners: (v: boolean) => void;
  setOnlyPoleSitters: (v: boolean) => void;
  setHideOrphans: (v: boolean) => void;
}

interface AppSidebarProps {
  filters: FiltersState;
  setters: SettersState;
  nodeCount: number;
  linkCount: number;
  totalNodes: number;
  totalLinks: number;
}

function SectionTitle({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <SidebarGroupLabel className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500 pb-2">
      <span className="text-zinc-600">{icon}</span>
      {children}
    </SidebarGroupLabel>
  );
}

function ToggleRow({
  id,
  label,
  checked,
  onCheckedChange,
  icon,
  description,
  disabled,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  icon?: React.ReactNode;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between gap-4 group py-2 px-3 rounded-xl transition-colors duration-150 ${disabled ? "opacity-40 pointer-events-none" : "hover:bg-white/[0.03]"}`}>
      <div className="flex items-center gap-2.5">
        {icon && (
          <span className={`text-zinc-500 transition-colors ${!disabled && "group-hover:text-zinc-400"}`}>
            {icon}
          </span>
        )}
        <div>
          <Label
            htmlFor={id}
            className={`text-sm font-medium text-zinc-300 leading-none ${!disabled && "cursor-pointer"}`}
          >
            {label}
          </Label>
          {description && (
            <p className="text-[10px] text-zinc-600 mt-0.5">{description}</p>
          )}
        </div>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className="data-[state=checked]:bg-red-500"
      />
    </div>
  );
}

export function AppSidebar({
  filters,
  setters,
  nodeCount,
  linkCount,
  totalNodes,
  totalLinks,
}: AppSidebarProps) {
  const toggleArray = (
    arr: string[],
    val: string,
    setter: (v: string[]) => void,
  ) => {
    setter(arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val]);
  };

  return (
    <Sidebar
      className="border-r-0"
      style={{
        background: "linear-gradient(180deg, #0a0a0a 0%, #080808 100%)",
        borderRight: "1px solid rgba(255,255,255,0.05)",
      }}
    >
      {/* Header */}
      <SidebarHeader className="px-5 py-5 border-b border-white/[0.04]">
        <div className="flex items-center gap-3">
          {/* Logo mark */}
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center flex-shrink-0 shadow-lg shadow-red-500/20">
            <svg
              viewBox="0 0 24 24"
              className="h-4.5 w-4.5 text-white fill-white"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle cx="12" cy="12" r="3" />
              <circle cx="4" cy="6" r="2" opacity="0.7" />
              <circle cx="20" cy="6" r="2" opacity="0.7" />
              <circle cx="4" cy="18" r="2" opacity="0.7" />
              <circle cx="20" cy="18" r="2" opacity="0.7" />
              <line
                x1="12"
                y1="12"
                x2="4"
                y2="6"
                stroke="white"
                strokeWidth="1.5"
                opacity="0.5"
              />
              <line
                x1="12"
                y1="12"
                x2="20"
                y2="6"
                stroke="white"
                strokeWidth="1.5"
                opacity="0.5"
              />
              <line
                x1="12"
                y1="12"
                x2="4"
                y2="18"
                stroke="white"
                strokeWidth="1.5"
                opacity="0.5"
              />
              <line
                x1="12"
                y1="12"
                x2="20"
                y2="18"
                stroke="white"
                strokeWidth="1.5"
                opacity="0.5"
              />
            </svg>
          </div>
          <div>
            <h1
              className="text-sm font-bold text-white tracking-tight"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              SportsMesh
            </h1>
            <p className="text-[10px] text-zinc-600 font-medium uppercase tracking-widest">
              F1 Network
            </p>
          </div>
        </div>
      </SidebarHeader>

      <ScrollArea className="flex-1 scrollbar-thin">
        <SidebarContent className="px-3 py-3 gap-0">
          {/* View Mode */}
          <SidebarGroup className="pb-4">
            <SectionTitle icon={<SlidersHorizontal className="h-3 w-3" />}>
              Visualization
            </SectionTitle>
            <SidebarGroupContent className="space-y-0.5">
              <ToggleRow
                id="use-images"
                label="Driver Images"
                icon={<Radio className="h-3.5 w-3.5" />}
                description="Render profile photos"
                checked={filters.useImages}
                onCheckedChange={setters.setUseImages}
              />
              <ToggleRow
                id="show-all-names"
                label="Show All Driver Names"
                icon={<Type className="h-3.5 w-3.5" />}
                description="Always show name labels"
                checked={filters.showAllNames}
                onCheckedChange={setters.setShowAllNames}
              />
              <ToggleRow
                id="hide-orphans"
                label="Hide Isolated Nodes"
                icon={<Network className="h-3.5 w-3.5" />}
                description="Exclude nodes with no connections"
                checked={filters.hideOrphans}
                onCheckedChange={setters.setHideOrphans}
              />
            </SidebarGroupContent>
          </SidebarGroup>

          <Separator className="bg-white/[0.04] mb-4" />

          {/* Drivers Node Group */}
          {(() => {
            const isDriverActive = filters.activeTypes.includes("driver");
            return (
              <SidebarGroup className="pb-4">
                <SectionTitle icon={<Radio className="h-3.5 w-3.5" />}>
                  Drivers
                </SectionTitle>
                <SidebarGroupContent className="space-y-0.5">
                  <ToggleRow
                    id="show-drivers"
                    label="Show Drivers"
                    icon={<Radio className="h-3.5 w-3.5" />}
                    checked={isDriverActive}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeTypes,
                        "driver",
                        setters.setActiveTypes,
                      )
                    }
                  />
                  <ToggleRow
                    id="all-drivers"
                    label="All Drivers"
                    icon={<Users2 className="h-3.5 w-3.5" />}
                    checked={filters.allDrivers}
                    onCheckedChange={setters.setAllDrivers}
                    disabled={!isDriverActive}
                  />
                  <ToggleRow
                    id="only-champions"
                    label="Champions"
                    icon={<Trophy className="h-3.5 w-3.5" />}
                    checked={filters.onlyChampions}
                    onCheckedChange={setters.setOnlyChampions}
                    disabled={!isDriverActive}
                  />
                  <ToggleRow
                    id="only-winners"
                    label="Race Winners"
                    icon={<Flag className="h-3.5 w-3.5" />}
                    checked={filters.onlyRaceWinners}
                    onCheckedChange={setters.setOnlyRaceWinners}
                    disabled={!isDriverActive}
                  />
                  <ToggleRow
                    id="only-poles"
                    label="Pole Sitters"
                    icon={<Zap className="h-3.5 w-3.5" />}
                    checked={filters.onlyPoleSitters}
                    onCheckedChange={setters.setOnlyPoleSitters}
                    disabled={!isDriverActive}
                  />
                  <ToggleRow
                    id="link-raced-for-driver"
                    label="Raced For"
                    icon={<Network className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("raced_for")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "raced_for",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isDriverActive}
                  />
                  <ToggleRow
                    id="link-teammate"
                    label="Teammates"
                    icon={<Users2 className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("teammate")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "teammate",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isDriverActive}
                  />
                  <ToggleRow
                    id="link-title-rival"
                    label="Title Rivals"
                    icon={<Zap className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("title_rival")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "title_rival",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isDriverActive}
                  />
                  <ToggleRow
                    id="link-shared-podium"
                    label="Shared Podiums"
                    icon={<Trophy className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("shared_podium")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "shared_podium",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isDriverActive}
                  />

                  {/* Min Races Slider */}
                  <div className={`px-3 pt-4 pb-1 transition-opacity duration-150 ${!isDriverActive ? "opacity-40 pointer-events-none" : ""}`}>
                    <div className="flex justify-between items-center mb-3">
                      <Label className="text-xs font-medium text-zinc-400">
                        Min. Shared Races
                      </Label>
                      <span
                        className="text-xs font-bold tabular-nums rounded-md px-2 py-0.5"
                        style={{
                          background: "rgba(239,68,68,0.15)",
                          color: "#f87171",
                        }}
                      >
                        {filters.minRaces[0]}
                      </span>
                    </div>
                    <Slider
                      value={filters.minRaces}
                      onValueChange={setters.setMinRaces}
                      min={1}
                      max={50}
                      step={1}
                      className="[&_[role=slider]]:bg-red-500 [&_[role=slider]]:border-red-600 [&_.bg-primary]:bg-red-500"
                    />
                    <div className="flex justify-between text-[10px] text-zinc-700 mt-1.5">
                      <span>1 race</span>
                      <span>50 races</span>
                    </div>
                  </div>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })()}

          <Separator className="bg-white/[0.04] mb-4" />

          {/* Constructors Node Group */}
          {(() => {
            const isConstructorActive = filters.activeTypes.includes("constructor");
            return (
              <SidebarGroup className="pb-4">
                <SectionTitle icon={<Cpu className="h-3.5 w-3.5" />}>
                  Constructors
                </SectionTitle>
                <SidebarGroupContent className="space-y-0.5">
                  <ToggleRow
                    id="show-constructors"
                    label="Show Constructors"
                    icon={<Cpu className="h-3.5 w-3.5" />}
                    checked={isConstructorActive}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeTypes,
                        "constructor",
                        setters.setActiveTypes,
                      )
                    }
                  />
                  <ToggleRow
                    id="link-raced-for-constructor"
                    label="Raced For"
                    icon={<Network className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("raced_for")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "raced_for",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isConstructorActive}
                  />
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })()}

          <Separator className="bg-white/[0.04] mb-4" />

          {/* Eras Node Group */}
          {(() => {
            const isEraActive = filters.activeTypes.includes("era");
            return (
              <SidebarGroup className="pb-4">
                <SectionTitle icon={<Clock4 className="h-3.5 w-3.5" />}>
                  Eras
                </SectionTitle>
                <SidebarGroupContent className="space-y-0.5">
                  <ToggleRow
                    id="show-eras"
                    label="Show Eras"
                    icon={<Clock4 className="h-3.5 w-3.5" />}
                    checked={isEraActive}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeTypes,
                        "era",
                        setters.setActiveTypes,
                      )
                    }
                  />
                  <ToggleRow
                    id="link-era"
                    label="Era Links"
                    icon={<Layers3 className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("active_in_era")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "active_in_era",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isEraActive}
                  />
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })()}

          <Separator className="bg-white/[0.04] mb-4" />

          {/* Circuits Node Group */}
          {(() => {
            const isCircuitActive = filters.activeTypes.includes("circuit");
            return (
              <SidebarGroup className="pb-4">
                <SectionTitle icon={<Flag className="h-3.5 w-3.5" />}>
                  Circuits
                </SectionTitle>
                <SidebarGroupContent className="space-y-0.5">
                  <ToggleRow
                    id="show-circuits"
                    label="Show Circuits"
                    icon={<Flag className="h-3.5 w-3.5" />}
                    checked={isCircuitActive}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeTypes,
                        "circuit",
                        setters.setActiveTypes,
                      )
                    }
                  />
                  <ToggleRow
                    id="link-won-at"
                    label="Wins at Circuit"
                    icon={<Flag className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("won_at")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "won_at",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isCircuitActive}
                  />
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })()}

          <Separator className="bg-white/[0.04] mb-4" />

          {/* Nationalities Node Group */}
          {(() => {
            const isNationalityActive = filters.activeTypes.includes("nationality");
            return (
              <SidebarGroup className="pb-4">
                <SectionTitle icon={<Globe className="h-3.5 w-3.5" />}>
                  Nationalities
                </SectionTitle>
                <SidebarGroupContent className="space-y-0.5">
                  <ToggleRow
                    id="show-nationalities"
                    label="Show Nationalities"
                    icon={<Globe className="h-3.5 w-3.5" />}
                    checked={isNationalityActive}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeTypes,
                        "nationality",
                        setters.setActiveTypes,
                      )
                    }
                  />
                  <ToggleRow
                    id="link-nationality"
                    label="Nationality Links"
                    icon={<Globe className="h-3.5 w-3.5" />}
                    checked={filters.activeEdgeTypes.includes("nationality_of")}
                    onCheckedChange={() =>
                      toggleArray(
                        filters.activeEdgeTypes,
                        "nationality_of",
                        setters.setActiveEdgeTypes,
                      )
                    }
                    disabled={!isNationalityActive}
                  />
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })()}
        </SidebarContent>
      </ScrollArea>

      {/* Footer Stats */}
      <SidebarFooter className="px-4 py-3 border-t border-white/[0.04]">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.05] p-2.5 text-center">
            <div className="text-sm font-bold text-zinc-100 tabular-nums">
              {nodeCount.toLocaleString()}
              <span className="text-zinc-700 font-normal">
                /{totalNodes.toLocaleString()}
              </span>
            </div>
            <div className="text-[9px] uppercase tracking-widest text-zinc-600 mt-0.5">
              Nodes
            </div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.05] p-2.5 text-center">
            <div className="text-sm font-bold text-zinc-100 tabular-nums">
              {linkCount.toLocaleString()}
              <span className="text-zinc-700 font-normal">
                /{totalLinks.toLocaleString()}
              </span>
            </div>
            <div className="text-[9px] uppercase tracking-widest text-zinc-600 mt-0.5">
              Edges
            </div>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
