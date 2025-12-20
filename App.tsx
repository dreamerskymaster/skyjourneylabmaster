
import React, { useState, useMemo } from 'react';
import { FlightVisualizer, City, Path } from './components/FlightVisualizer';
import { resolveCityCoordinates } from './services/geoService';

const INITIAL_CITY: City = { lat: 19.0760, lon: 72.8777, label: "Mumbai", color: 0x6366f1 };

const App: React.FC = () => {
  const [selectedPath, setSelectedPath] = useState<City[]>([INITIAL_CITY]);
  const [isVisualizing, setIsVisualizing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const finalPaths = useMemo(() => {
    const paths: Path[] = [];
    for (let i = 0; i < selectedPath.length - 1; i++) {
      const from = selectedPath[i];
      const to = selectedPath[i + 1];
      paths.push({
        from,
        to,
        duration: 3000, 
        altitude: 35000
      });
    }
    return paths;
  }, [selectedPath]);

  const handleAddDestination = (city: City) => {
    setSelectedPath([...selectedPath, city]);
  };

  const handleRemoveWaypoint = (index: number) => {
    if (selectedPath.length <= 1) return;
    const newPath = [...selectedPath];
    newPath.splice(index, 1);
    setSelectedPath(newPath);
  };

  const handleMoveWaypoint = (index: number, direction: 'up' | 'down') => {
    const newPath = [...selectedPath];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newPath.length) return;
    
    const temp = newPath[index];
    newPath[index] = newPath[targetIndex];
    newPath[targetIndex] = temp;
    setSelectedPath(newPath);
  };

  const handleCustomSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const resolvedCity = await resolveCityCoordinates(searchQuery);
      handleAddDestination(resolvedCity);
      setSearchQuery('');
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not find location.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleReset = () => {
    setIsVisualizing(false);
    setSelectedPath([INITIAL_CITY]);
  };

  return (
    <div className="h-screen w-screen bg-[#02040a] overflow-hidden relative font-sans text-white flex flex-col">
      {/* Branding Header */}
      <header className="fixed top-0 left-0 w-full z-50 p-6 md:p-8 flex justify-between items-center pointer-events-none">
        <div className="flex items-center gap-4 pointer-events-auto">
          <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center shadow-lg shadow-indigo-500/20 border border-indigo-400/30">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Antigravity</h1>
            <p className="text-[10px] text-gray-500 font-mono tracking-widest uppercase">SkyMaster Engine</p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full overflow-y-auto pt-24 md:pt-32 pb-24">
        {!isVisualizing ? (
          <div className="flex flex-col items-center justify-center min-h-full px-6 text-center animate-in fade-in duration-700">
            <div className="max-w-3xl w-full">
              <span className="text-indigo-400 font-mono text-xs tracking-widest uppercase mb-4 block">Geodesic Path Planner</span>
              <h2 className="text-4xl md:text-6xl font-black tracking-tighter mb-12">SkyMaster <br/><span className="text-gray-500 italic">Journey Lab</span></h2>

              <div className="bg-white/[0.02] border border-white/10 rounded-[2rem] p-6 md:p-10 backdrop-blur-3xl shadow-2xl space-y-8">
                {/* Waypoint List with Reordering and Deletion */}
                <div className="space-y-3">
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">Route Milestones</p>
                  <div className="flex flex-col gap-2">
                    {selectedPath.map((city, idx) => (
                      <div 
                        key={`${city.label}-${idx}`} 
                        className="group flex items-center justify-between gap-4 p-3 bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 rounded-2xl transition-all"
                      >
                        <div className="flex items-center gap-4">
                          <span className="text-[10px] font-mono text-indigo-500 font-bold w-4">0{idx + 1}</span>
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: `#${city.color.toString(16).padStart(6, '0')}` }}></div>
                          <span className="text-sm font-medium tracking-tight">{city.label}</span>
                        </div>
                        
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {idx > 0 && (
                            <button 
                              onClick={() => handleMoveWaypoint(idx, 'up')}
                              className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                              title="Move Up"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
                            </button>
                          )}
                          {idx < selectedPath.length - 1 && (
                            <button 
                              onClick={() => handleMoveWaypoint(idx, 'down')}
                              className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                              title="Move Down"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </button>
                          )}
                          <button 
                            onClick={() => handleRemoveWaypoint(idx)}
                            disabled={selectedPath.length <= 1}
                            className="p-1.5 hover:bg-red-500/20 rounded-lg text-gray-500 hover:text-red-400 transition-colors ml-2 disabled:opacity-0"
                            title="Remove"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleCustomSearch} className="pt-4 border-t border-white/5">
                  <div className="relative group">
                    <input 
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Add another destination..."
                      className="w-full h-14 bg-white/[0.03] border border-white/10 rounded-2xl px-6 text-sm focus:outline-none focus:border-indigo-500/50 transition-all text-center placeholder:text-gray-600"
                    />
                  </div>
                  <button 
                    disabled={isSearching}
                    className="w-full mt-4 py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] transition-all disabled:opacity-50"
                  >
                    {isSearching ? 'Synchronizing Location...' : 'Add Waypoint to Route'}
                  </button>
                </form>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 justify-center mt-12">
                <button
                  onClick={handleReset}
                  className="px-10 py-5 text-gray-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-[0.3em]"
                >
                  Clear All
                </button>
                <button
                  onClick={() => setIsVisualizing(true)}
                  disabled={finalPaths.length === 0}
                  className="group px-12 py-5 bg-indigo-600 hover:bg-indigo-500 rounded-full font-black text-[10px] uppercase tracking-[0.3em] shadow-2xl shadow-indigo-500/40 disabled:opacity-50 disabled:shadow-none transition-all flex items-center justify-center gap-3"
                >
                  Run Visualization
                  <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <FlightVisualizer initialPaths={finalPaths} onReset={handleReset} />
        )}
      </main>

      <footer className="fixed bottom-0 left-0 w-full p-6 text-center pointer-events-none opacity-30 z-50">
        <p className="text-[8px] uppercase tracking-[0.6em] font-black text-white/50">
          Antigravity Dynamics // SkyMaster Visual Engine v2.5
        </p>
      </footer>
    </div>
  );
};

export default App;
