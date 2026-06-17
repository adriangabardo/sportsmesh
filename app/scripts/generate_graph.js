import fs from 'fs';
import { parse } from 'csv-parse/sync';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), '../data');
const OUT_FILE = path.resolve(process.cwd(), 'public/graph_data.json');

function loadCsv(filename) {
  const content = fs.readFileSync(path.join(DATA_DIR, filename), 'utf-8');
  return parse(content, { columns: true, skip_empty_lines: true });
}

function run() {
  console.log('Loading CSVs...');
  const drivers = loadCsv('drivers.csv');
  const constructors = loadCsv('constructors.csv');
  const races = loadCsv('races.csv');
  const results = loadCsv('results.csv');
  const driverStandings = loadCsv('driver_standings.csv');
  const circuits = loadCsv('circuits.csv');

  console.log('Processing data...');

  const nodes = [];
  const links = [];

  const driverMap = new Map();
  const constructorMap = new Map();
  const raceMap = new Map();
  const circuitMap = new Map();
  const driverAttributes = new Map();

  // 1. Process Races
  races.forEach(r => {
    raceMap.set(r.raceId, { 
      year: parseInt(r.year, 10), 
      round: parseInt(r.round, 10),
      circuitId: r.circuitId 
    });
  });

  // 2. Find Champions
  // First, find the last race of each year
  const lastRaceOfYear = new Map(); // year -> raceId
  const yearMaxRound = new Map();
  races.forEach(r => {
    const year = parseInt(r.year, 10);
    const round = parseInt(r.round, 10);
    if (!yearMaxRound.has(year) || round > yearMaxRound.get(year)) {
      yearMaxRound.set(year, round);
      lastRaceOfYear.set(year, r.raceId);
    }
  });

  const championDriverIds = new Set();
  const finalRaces = new Set(Array.from(lastRaceOfYear.values()));
  driverStandings.forEach(s => {
    if (finalRaces.has(s.raceId) && s.position === "1") {
      championDriverIds.add(s.driverId);
    }
  });

  // 3. Process Results to find Race Winners, Pole Sitters, and Edges
  const driverConstructorRaces = new Map(); // "driverId-constructorId" -> count
  const driverDecades = new Map(); // driverId -> Set of decades
  const constructorDecades = new Map(); // constructorId -> Set of decades
  
  // To find teammates: group drivers by (raceId + constructorId)
  const raceConstructorDrivers = new Map(); // "raceId-constructorId" -> Set of driverIds

  // For shared podiums: group drivers by raceId (finish positions 1, 2, 3)
  const racePodiums = new Map(); // raceId -> Set of driverIds

  // For wins at circuits
  const driverCircuitWins = new Map(); // "dId-circuitId" -> count
  const constructorCircuitWins = new Map(); // "cId-circuitId" -> count

  results.forEach(res => {
    const dId = res.driverId;
    const cId = res.constructorId;
    const raceId = res.raceId;
    const race = raceMap.get(raceId);
    
    if (!race) return;
    
    const decade = Math.floor(race.year / 10) * 10;
    
    // Attributes init
    if (!driverAttributes.has(dId)) {
      driverAttributes.set(dId, { isRaceWinner: false, isPoleSitter: false, races: 0 });
    }
    const attr = driverAttributes.get(dId);
    attr.races++;
    if (res.position === "1") attr.isRaceWinner = true;
    if (res.grid === "1") attr.isPoleSitter = true;

    // Decades
    if (!driverDecades.has(dId)) driverDecades.set(dId, new Set());
    driverDecades.get(dId).add(decade);
    
    if (!constructorDecades.has(cId)) constructorDecades.set(cId, new Set());
    constructorDecades.get(cId).add(decade);

    // Driver-Constructor Edge
    const dcKey = `${dId}-${cId}`;
    driverConstructorRaces.set(dcKey, (driverConstructorRaces.get(dcKey) || 0) + 1);

    // Teammates Grouping
    const rcKey = `${raceId}-${cId}`;
    if (!raceConstructorDrivers.has(rcKey)) raceConstructorDrivers.set(rcKey, new Set());
    raceConstructorDrivers.get(rcKey).add(dId);

    // Shared Podiums Grouping (positions 1, 2, 3)
    const posOrder = parseInt(res.positionOrder, 10);
    if (posOrder >= 1 && posOrder <= 3) {
      if (!racePodiums.has(raceId)) racePodiums.set(raceId, new Set());
      racePodiums.get(raceId).add(dId);
    }

    // Circuit Wins Grouping
    if (res.position === "1" && race.circuitId) {
      const dcwKey = `${dId}-${race.circuitId}`;
      driverCircuitWins.set(dcwKey, (driverCircuitWins.get(dcwKey) || 0) + 1);

      const ccwKey = `${cId}-${race.circuitId}`;
      constructorCircuitWins.set(ccwKey, (constructorCircuitWins.get(ccwKey) || 0) + 1);
    }
  });

  // 4. Build Nodes
  // Drivers
  drivers.forEach(d => {
    const attr = driverAttributes.get(d.driverId) || { isRaceWinner: false, isPoleSitter: false, races: 0 };
    // Only include drivers who actually raced
    if (attr.races > 0) {
      nodes.push({
        id: `driver_${d.driverId}`,
        type: 'driver',
        name: `${d.forename} ${d.surname}`,
        nationality: d.nationality,
        isChampion: championDriverIds.has(d.driverId),
        isRaceWinner: attr.isRaceWinner,
        isPoleSitter: attr.isPoleSitter,
        imgUrl: d.url, // Wikipedia URL
      });
      driverMap.set(d.driverId, true);
    }
  });

  // Constructors
  constructors.forEach(c => {
    if (constructorDecades.has(c.constructorId)) {
      nodes.push({
        id: `constructor_${c.constructorId}`,
        type: 'constructor',
        name: c.name,
        nationality: c.nationality,
      });
      constructorMap.set(c.constructorId, true);
    }
  });

  // Circuits
  circuits.forEach(c => {
    nodes.push({
      id: `circuit_${c.circuitId}`,
      type: 'circuit',
      name: c.name,
      location: c.location,
      country: c.country,
    });
    circuitMap.set(c.circuitId, true);
  });

  // Nationalities
  const uniqueNationalities = new Set();
  drivers.forEach(d => {
    if (driverMap.has(d.driverId) && d.nationality) {
      uniqueNationalities.add(d.nationality);
    }
  });
  constructors.forEach(c => {
    if (constructorMap.has(c.constructorId) && c.nationality) {
      uniqueNationalities.add(c.nationality);
    }
  });

  uniqueNationalities.forEach(nat => {
    nodes.push({
      id: `nationality_${nat}`,
      type: 'nationality',
      name: nat,
    });
  });

  // Era nodes
  const allDecades = new Set([
    ...Array.from(driverDecades.values()).flatMap(s => Array.from(s)), 
    ...Array.from(constructorDecades.values()).flatMap(s => Array.from(s))
  ]);
  allDecades.forEach(decade => {
    nodes.push({
      id: `era_${decade}`,
      type: 'era',
      name: `${decade}s`
    });
  });

  // 5. Build Edges
  // Driver-Constructor
  driverConstructorRaces.forEach((count, key) => {
    const [dId, cId] = key.split('-');
    if (driverMap.has(dId) && constructorMap.has(cId)) {
      links.push({
        source: `driver_${dId}`,
        target: `constructor_${cId}`,
        type: 'raced_for',
        weight: count
      });
    }
  });

  // Teammates
  const teammatePairs = new Map(); // "dId1-dId2" -> count
  raceConstructorDrivers.forEach((driverSet) => {
    const dIds = Array.from(driverSet).sort();
    for (let i = 0; i < dIds.length; i++) {
      for (let j = i + 1; j < dIds.length; j++) {
        const pairKey = `${dIds[i]}-${dIds[j]}`;
        teammatePairs.set(pairKey, (teammatePairs.get(pairKey) || 0) + 1);
      }
    }
  });

  teammatePairs.forEach((count, key) => {
    const [dId1, dId2] = key.split('-');
    if (driverMap.has(dId1) && driverMap.has(dId2)) {
      links.push({
        source: `driver_${dId1}`,
        target: `driver_${dId2}`,
        type: 'teammate',
        weight: count
      });
    }
  });

  // Driver-Era
  driverDecades.forEach((decades, dId) => {
    if (driverMap.has(dId)) {
      decades.forEach(decade => {
        links.push({
          source: `driver_${dId}`,
          target: `era_${decade}`,
          type: 'active_in_era',
          weight: 1
        });
      });
    }
  });

  // Constructor-Era
  constructorDecades.forEach((decades, cId) => {
    if (constructorMap.has(cId)) {
      decades.forEach(decade => {
        links.push({
          source: `constructor_${cId}`,
          target: `era_${decade}`,
          type: 'active_in_era',
          weight: 1
        });
      });
    }
  });

  // Shared Podiums
  const sharedPodiumPairs = new Map(); // "dId1-dId2" -> count
  racePodiums.forEach((driverSet) => {
    const dIds = Array.from(driverSet).sort();
    for (let i = 0; i < dIds.length; i++) {
      for (let j = i + 1; j < dIds.length; j++) {
        const pairKey = `${dIds[i]}-${dIds[j]}`;
        sharedPodiumPairs.set(pairKey, (sharedPodiumPairs.get(pairKey) || 0) + 1);
      }
    }
  });

  sharedPodiumPairs.forEach((count, key) => {
    const [dId1, dId2] = key.split('-');
    if (driverMap.has(dId1) && driverMap.has(dId2)) {
      links.push({
        source: `driver_${dId1}`,
        target: `driver_${dId2}`,
        type: 'shared_podium',
        weight: count
      });
    }
  });

  // Wins at Circuits (Drivers & Constructors)
  driverCircuitWins.forEach((count, key) => {
    const [dId, circuitId] = key.split('-');
    if (driverMap.has(dId) && circuitMap.has(circuitId)) {
      links.push({
        source: `driver_${dId}`,
        target: `circuit_${circuitId}`,
        type: 'won_at',
        weight: count
      });
    }
  });

  constructorCircuitWins.forEach((count, key) => {
    const [cId, circuitId] = key.split('-');
    if (constructorMap.has(cId) && circuitMap.has(circuitId)) {
      links.push({
        source: `constructor_${cId}`,
        target: `circuit_${circuitId}`,
        type: 'won_at',
        weight: count
      });
    }
  });

  // Nationalities (Drivers & Constructors)
  drivers.forEach(d => {
    if (driverMap.has(d.driverId) && d.nationality) {
      links.push({
        source: `driver_${d.driverId}`,
        target: `nationality_${d.nationality}`,
        type: 'nationality_of',
        weight: 1
      });
    }
  });

  constructors.forEach(c => {
    if (constructorMap.has(c.constructorId) && c.nationality) {
      links.push({
        source: `constructor_${c.constructorId}`,
        target: `nationality_${c.nationality}`,
        type: 'nationality_of',
        weight: 1
      });
    }
  });

  // Championship Rivals (points gap <= 15% of champion's points)
  const finalRacesList = new Set(Array.from(lastRaceOfYear.values()));
  const standingsByRace = new Map(); // raceId -> array of { driverId, points, position }
  
  driverStandings.forEach(s => {
    if (finalRacesList.has(s.raceId)) {
      if (!standingsByRace.has(s.raceId)) {
        standingsByRace.set(s.raceId, []);
      }
      standingsByRace.get(s.raceId).push({
        driverId: s.driverId,
        points: parseFloat(s.points) || 0,
        position: parseInt(s.position, 10) || 999
      });
    }
  });

  const RIVALRY_THRESHOLD_PCT = 0.15;
  const championshipRivals = new Map(); // "dId1-dId2" -> count

  standingsByRace.forEach((standings) => {
    // Sort by position ascending
    standings.sort((a, b) => a.position - b.position);

    // Find the champion (position == 1)
    const champ = standings.find(s => s.position === 1);
    if (!champ || champ.points === 0) return;

    const pMax = champ.points;
    const maxDiff = pMax * RIVALRY_THRESHOLD_PCT;

    // Only consider top 5 drivers in standings to focus on real contenders
    const contenders = standings.filter(s => s.position <= 5);

    for (let i = 0; i < contenders.length; i++) {
      for (let j = i + 1; j < contenders.length; j++) {
        const diff = Math.abs(contenders[i].points - contenders[j].points);
        if (diff <= maxDiff) {
          const pairKey = [contenders[i].driverId, contenders[j].driverId].sort().join('-');
          championshipRivals.set(pairKey, (championshipRivals.get(pairKey) || 0) + 1);
        }
      }
    }
  });

  championshipRivals.forEach((count, key) => {
    const [dId1, dId2] = key.split('-');
    if (driverMap.has(dId1) && driverMap.has(dId2)) {
      links.push({
        source: `driver_${dId1}`,
        target: `driver_${dId2}`,
        type: 'title_rival',
        weight: count
      });
    }
  });

  console.log(`Generated ${nodes.length} nodes and ${links.length} links.`);
  
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify({ nodes, links }));
  console.log(`Saved to ${OUT_FILE}`);
}

run();
