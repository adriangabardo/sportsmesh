import { X, Trophy, Flag, Zap, Globe2, Network, Users2 } from 'lucide-react';
import type { NodeData, LinkData } from '../App';
import { Badge } from './ui/badge';

interface NodeDetailPanelProps {
  node: NodeData;
  onClose: () => void;
  links: LinkData[];
}

const statItem = (icon: React.ReactNode, label: string, value: React.ReactNode) => (
  <div className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
    <div className="flex items-center gap-2 text-zinc-500">
      {icon}
      <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
    </div>
    <div className="text-sm font-semibold text-zinc-100">{value}</div>
  </div>
);

export function NodeDetailPanel({ node, onClose, links }: NodeDetailPanelProps) {
  // Count connections for this node
  const connections = links.filter(l => {
    const srcId = typeof l.source === 'object' ? l.source.id : l.source;
    const tgtId = typeof l.target === 'object' ? l.target.id : l.target;
    return srcId === node.id || tgtId === node.id;
  });

  const teammates = connections.filter(l => l.type === 'teammate').length;
  const teams = connections.filter(l => l.type === 'raced_for').length;
  const eras = connections.filter(l => l.type === 'active_in_era').length;

  const typeColor = {
    driver: 'from-red-500/20 to-orange-500/10 border-red-500/20',
    constructor: 'from-blue-500/20 to-cyan-500/10 border-blue-500/20',
    era: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/20',
    circuit: 'from-pink-500/20 to-rose-500/10 border-pink-500/20',
    nationality: 'from-violet-500/20 to-fuchsia-500/10 border-violet-500/20',
  }[node.type];

  const typeAccent = {
    driver: '#ef4444',
    constructor: '#3b82f6',
    era: '#10b981',
    circuit: '#ec4899',
    nationality: '#8b5cf6',
  }[node.type];

  return (
    <div className="absolute bottom-6 right-6 z-30 w-72 animate-in slide-in-from-bottom-4 fade-in duration-200">
      <div className="glass-strong rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className={`relative bg-gradient-to-br ${typeColor} border-b border-white/[0.06] p-4`}>
          {/* Accent dot */}
          <div
            className="absolute top-4 left-4 h-1 w-12 rounded-full opacity-60"
            style={{ background: typeAccent }}
          />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-all duration-150"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="mt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-500 mb-1">
              {node.type}
            </p>
            <h3 className="text-lg font-bold text-white leading-tight">{node.name}</h3>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-0.5">
          {/* Badges */}
          {node.type === 'driver' && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {node.isChampion && (
                <Badge className="bg-yellow-500/15 text-yellow-400 border-yellow-500/25 hover:bg-yellow-500/20 text-[10px] font-semibold uppercase tracking-wider gap-1">
                  <Trophy className="h-2.5 w-2.5" />Champion
                </Badge>
              )}
              {node.isRaceWinner && (
                <Badge className="bg-red-500/15 text-red-400 border-red-500/25 hover:bg-red-500/20 text-[10px] font-semibold uppercase tracking-wider gap-1">
                  <Flag className="h-2.5 w-2.5" />Winner
                </Badge>
              )}
              {node.isPoleSitter && (
                <Badge className="bg-purple-500/15 text-purple-400 border-purple-500/25 hover:bg-purple-500/20 text-[10px] font-semibold uppercase tracking-wider gap-1">
                  <Zap className="h-2.5 w-2.5" />Pole
                </Badge>
              )}
              {!node.isChampion && !node.isRaceWinner && !node.isPoleSitter && (
                <Badge className="bg-zinc-800 text-zinc-500 border-zinc-700 text-[10px] uppercase tracking-wider">
                  Competitor
                </Badge>
              )}
            </div>
          )}

          {/* Stats */}
          <div className="space-y-0">
            {node.nationality && statItem(
              <Globe2 className="h-3.5 w-3.5" />,
              'Nationality',
              <span className="text-zinc-300">{node.nationality}</span>
            )}
            {node.type === 'driver' && (
              <>
                {statItem(<Users2 className="h-3.5 w-3.5" />, 'Teammates', teammates)}
                {statItem(<Network className="h-3.5 w-3.5" />, 'Teams', teams)}
                {statItem(<Trophy className="h-3.5 w-3.5" />, 'Total Race Wins', connections.filter(l => l.type === 'won_at').reduce((sum, l) => sum + l.weight, 0))}
              </>
            )}
            {node.type === 'constructor' && (
              <>
                {statItem(<Users2 className="h-3.5 w-3.5" />, 'Drivers', connections.filter(l => l.type === 'raced_for').length)}
                {statItem(<Trophy className="h-3.5 w-3.5" />, 'Total Race Wins', connections.filter(l => l.type === 'won_at').reduce((sum, l) => sum + l.weight, 0))}
              </>
            )}
            {node.type === 'circuit' && (
              <>
                {node.location && statItem(<Globe2 className="h-3.5 w-3.5" />, 'Location', <span className="text-zinc-300">{node.location}</span>)}
                {node.country && statItem(<Globe2 className="h-3.5 w-3.5" />, 'Country', <span className="text-zinc-300">{node.country}</span>)}
                {statItem(<Trophy className="h-3.5 w-3.5" />, 'Total Races Hosted', connections.filter(l => l.type === 'won_at').reduce((sum, l) => sum + l.weight, 0))}
              </>
            )}
            {node.type === 'nationality' && (
              <>
                {statItem(<Users2 className="h-3.5 w-3.5" />, 'Connected Entities', connections.filter(l => l.type === 'nationality_of').length)}
              </>
            )}
            {eras > 0 && statItem(<Flag className="h-3.5 w-3.5" />, 'Eras Active', eras)}
            {statItem(<Network className="h-3.5 w-3.5" />, 'Total Connections', connections.length)}
          </div>
        </div>
      </div>
    </div>
  );
}
