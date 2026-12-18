import { useState, useRef, useEffect } from 'react';
import Map, { Marker, type MapRef } from 'react-map-gl/mapbox';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Globe, Search, ChevronDown, Plus, Minus, Crosshair, Layers, X, Landmark, Scroll, Bookmark, Loader2, Info } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import axios from '../axios';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Link, useNavigate } from 'react-router-dom';
import { useLocation } from 'react-router-dom';

interface CityFact {
    id?: number;
    name: string;
    country: string;
    latitude: number;
    longitude: number;
    population?: string;
    photo: string;
    fact: string;
}

export default function MapExplorer() {
    const { user, logout } = useAuth();
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const navigate = useNavigate(); 

    // --- TOAST NOTIFICATION STATE ---
    const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);

    // Auto-hide the toast after 3 seconds
    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };
    
    const mapRef = useRef<MapRef>(null);
    const location = useLocation();
    
    // UI & Map State
    const [selectedCity, setSelectedCity] = useState<CityFact | null>(null);
    const [selectedCollectionId, setSelectedCollectionId] = useState<string>('');
    const [mapZoom, setMapZoom] = useState(3.5);
    const [mapBounds, setMapBounds] = useState<{n: number, s: number, e: number, w: number} | null>(null);
    
    // Search State
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const searchContainerRef = useRef<HTMLDivElement>(null);

    // Click Outside listener
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
                setSearchResults([]);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Fetch user's collections
    const { data: collections, isLoading: loadingCollections } = useQuery({
        queryKey: ['collections'],
        queryFn: async () => {
            const response = await axios.get('/api/collections');
            return response.data;
        }
    });

    // --- NEW: DYNAMIC LANDMARK FETCHING ---
    const { data: dynamicLandmarks, isFetching: loadingLandmarks } = useQuery({
        queryKey: ['landmarks', mapBounds],
        queryFn: async () => {
            if (!mapBounds) return [];
            // Wikipedia GeoSearch API: Top|Left|Bottom|Right
            const url = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gsbbox=${mapBounds.n}|${mapBounds.w}|${mapBounds.s}|${mapBounds.e}&gslimit=15&format=json&origin=*`;
            const res = await fetch(url);
            const data = await res.json();
            
            // If the box is too large, Wiki throws an error. We fail gracefully.
            if (data.error) return []; 
            return data.query?.geosearch || [];
        },
        // ONLY fetch if we have bounds AND the user is zoomed in close enough (12+)
        enabled: !!mapBounds && mapZoom >= 12, 
        staleTime: 60000, // Cache local areas for 1 minute so panning back is instant
    });

    // Save fact mutation
    const saveFactMutation = useMutation({
        mutationFn: async (factData: any) => {
            const response = await axios.post('/api/saved-facts', factData);
            return response.data;
        },
        onSuccess: () => {
            setToast({ message: 'Discovery saved successfully! 🌍', type: 'success' });
            setSelectedCity(null);
            setSearchQuery('');
        },
        onError: (error: any) => {
            setToast({ 
                message: 'Failed to save: ' + (error.response?.data?.message || error.message), 
                type: 'error' 
            });
        }
    });

    // HANDLE SEARCH TYPING
    useEffect(() => {
        const delayDebounceFn = setTimeout(async () => {
            if (searchQuery.length > 2) {
                setIsSearching(true);
                try {
                    const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(searchQuery)}.json?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}&types=place,region`);
                    const data = await res.json();
                    setSearchResults(data.features);
                } catch (error) {
                    console.error("Search failed:", error);
                } finally {
                    setIsSearching(false);
                }
            } else {
                setSearchResults([]);
            }
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [searchQuery]);

    // HANDLE SEARCH RESULT CLICK
    const handleSelectLocation = async (feature: any) => {
        setSearchResults([]);
        setSearchQuery(feature.text);
        
        const [lng, lat] = feature.center;
        const placeName = feature.place_name.split(', ');
        const cityName = placeName[0];
        const countryName = placeName[placeName.length - 1];

        mapRef.current?.flyTo({ center: [lng, lat], zoom: 13, duration: 2500, essential: true });
        fetchWikipediaDetails(cityName, countryName, lat, lng);
    };

    // HANDLE GHOST PIN CLICK
    const handleLandmarkClick = (landmark: any) => {
        mapRef.current?.flyTo({ center: [landmark.lon, landmark.lat], zoom: 14, duration: 1500, essential: true });
        fetchWikipediaDetails(landmark.title, "Local Landmark", landmark.lat, landmark.lon);
    };

    // Helper to fetch the full Wikipedia summary
    const fetchWikipediaDetails = async (title: string, country: string, lat: number, lng: number) => {
        try {
            const wikiRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
            const wikiData = await wikiRes.json();

            setSelectedCity({
                name: title,
                country: country,
                latitude: lat,
                longitude: lng,
                population: 'N/A',
                photo: wikiData.thumbnail?.source || 'https://images.unsplash.com/photo-1524661135-423995f22d0b?w=700&auto=format&fit=crop&q=80',
                fact: wikiData.extract || `${title} is a notable location in this area.`,
            });
        } catch (err) {
            setSelectedCity({
                name: title,
                country: country,
                latitude: lat,
                longitude: lng,
                photo: 'https://images.unsplash.com/photo-1524661135-423995f22d0b?w=700&auto=format&fit=crop&q=80',
                fact: `Discovered location: ${title}.`,
            });
        }
    };
    
    const handleSaveFact = () => {
        if (!selectedCity || !selectedCollectionId) return;

        saveFactMutation.mutate({
            collection_id: selectedCollectionId,
            city_name: selectedCity.name,
            latitude: selectedCity.latitude,
            longitude: selectedCity.longitude,
            fact_title: `Discovered: ${selectedCity.name}`,
            fact_snippet: selectedCity.fact,
            display_order: 0,
            photo_url: selectedCity.photo
        });
    };

    // INTERCEPT NAVIGATION STATE FROM COLLECTIONS
    useEffect(() => {
        if (location.state?.flyToFact) {
            const fact = location.state.flyToFact;
            
            setSelectedCity({
                name: fact.city_name,
                country: 'Saved Discovery',
                latitude: Number(fact.latitude),
                longitude: Number(fact.longitude),
                photo: fact.photo_url || 'https://images.unsplash.com/photo-1524661135-423995f22d0b?w=700&auto=format&fit=crop&q=80',
                fact: fact.fact_snippet
            });

            setTimeout(() => {
                mapRef.current?.flyTo({
                    center: [Number(fact.longitude), Number(fact.latitude)],
                    zoom: 13,
                    duration: 3000,
                    essential: true
                });
            }, 500);

            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    // MAP CONTROLS LOGIC
    const handleZoomIn = () => mapRef.current?.zoomIn({ duration: 400 });
    const handleZoomOut = () => mapRef.current?.zoomOut({ duration: 400 });
    
    const handleCenterAfroEurasia = () => {
        mapRef.current?.flyTo({
            center: [40.0, 30.0],
            zoom: 2.2,
            duration: 2500,
            essential: true
        });
    };

    const handleResetView = () => {
        if (mapRef.current) {
            const currentCenter = mapRef.current.getCenter();
            mapRef.current.flyTo({
                center: [currentCenter.lng, currentCenter.lat],
                zoom: 4.5,
                duration: 2000,
                essential: true
            });
        }
    };

    return (
        <div className="h-[100dvh] w-full overflow-hidden bg-[#0D1B2A] flex flex-col font-sans relative">
            
            {/* TOAST NOTIFICATION */}
            {toast && (
                <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] animate-in slide-in-from-top-4 fade-in duration-300 w-11/12 md:w-auto max-w-sm">
                    <div className={`
                        flex items-center gap-3 px-5 py-3 rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.5)] backdrop-blur-md border 
                        ${toast.type === 'success' 
                            ? 'bg-[#0D1B2A]/90 border-[#C9A84C]/50 text-[#C9A84C]' 
                            : 'bg-red-950/90 border-red-500/50 text-red-400'
                        }
                    `}>
                        {toast.type === 'success' ? (
                            <Bookmark size={16} className="flex-shrink-0" />
                        ) : (
                            <X size={16} className="flex-shrink-0" />
                        )}
                        <span className="text-sm tracking-wide font-medium text-[#F5EDD6] line-clamp-2">
                            {toast.message}
                        </span>
                    </div>
                </div>
            )}

            {/* TOP BAR - Made responsive */}
            <nav className="relative z-50 flex items-center justify-between px-4 md:px-6 py-3 bg-[#0D1B2A]/90 backdrop-blur-md border-b border-[#C9A84C]/15 gap-2 md:gap-4">
                
                {/* Logo Area */}
                <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="w-7 h-7 rounded-full border border-[#C9A84C]/40 flex items-center justify-center">
                        <Globe size={14} color="#C9A84C" />
                    </div>
                    {/* Hidden on mobile to save space */}
                    <span className="font-serif text-sm tracking-[0.2em] uppercase text-[#F5EDD6] hidden md:block">HistoryDiscover</span>
                </div>

                {/* SEARCH BAR */}
                <div className="relative flex-1 max-w-[200px] sm:max-w-md md:max-w-none md:w-auto" ref={searchContainerRef}>
                    <div className="flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 bg-[#0D1B2A]/90 backdrop-blur-md border border-[#C9A84C]/20 rounded-full focus-within:border-[#C9A84C]/60 transition-colors w-full">
                        {isSearching ? <Loader2 size={14} className="animate-spin text-[#C9A84C] flex-shrink-0" /> : <Search size={14} color="rgba(201,168,76,0.6)" className="flex-shrink-0" />}
                        <input 
                            type="text" 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search city..." 
                            className="bg-transparent text-[#F5EDD6] text-sm outline-none w-full sm:w-[200px] md:w-[260px] placeholder:text-[#F5EDD6]/40"
                        />
                        {searchQuery && (
                            <button onClick={() => { setSearchQuery(''); setSearchResults([]); }} className="text-[#C9A84C]/50 hover:text-[#C9A84C] flex-shrink-0">
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    {/* Autocomplete Dropdown */}
                    {searchResults.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-[#1A2E45]/95 backdrop-blur-xl border border-[#C9A84C]/30 rounded-xl overflow-hidden shadow-2xl z-50 max-h-[40vh] overflow-y-auto">
                            {searchResults.map((result) => (
                                <button 
                                    key={result.id}
                                    onClick={() => handleSelectLocation(result)}
                                    className="w-full text-left px-4 py-3 hover:bg-[#C9A84C]/10 border-b border-[#C9A84C]/10 last:border-0 transition-colors flex flex-col"
                                >
                                    <span className="text-[#F5EDD6] text-sm font-medium">{result.text}</span>
                                    <span className="text-[#F5EDD6]/50 text-xs truncate w-full">{result.place_name}</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* User Actions */}
                <div className="flex items-center gap-3 md:gap-4 relative flex-shrink-0">
                    <Link to="/collections" className="text-xs tracking-widest uppercase text-[#F5EDD6]/60 hover:text-[#F5EDD6] transition hidden sm:block">
                        Collections
                    </Link>
                    
                    <div 
                        className="flex items-center gap-1 md:gap-2 cursor-pointer"
                        onClick={() => setIsProfileOpen(!isProfileOpen)}
                    >
                        <img 
                            src={user?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.name || 'U'}&backgroundColor=1A2E45&textColor=C9A84C`} 
                            className="w-8 h-8 rounded-full border border-[#C9A84C]/30 object-cover" 
                            alt={user?.name || 'Explorer'}
                        />
                        <ChevronDown size={14} className={`text-[#C9A84C]/50 transition-transform hidden sm:block ${isProfileOpen ? 'rotate-180' : ''}`} />
                    </div>

                    {/* Dropdown Menu */}
                    {isProfileOpen && (
                        <div className="absolute top-full right-0 mt-3 w-48 bg-[#1A2E45]/95 backdrop-blur-xl border border-[#C9A84C]/30 rounded-xl overflow-hidden shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-200">
                            <div className="px-4 py-3 border-b border-[#C9A84C]/10 bg-[#0D1B2A]/50">
                                <p className="text-sm font-medium text-[#F5EDD6] truncate">{user?.name}</p>
                                <p className="text-xs text-[#F5EDD6]/50 truncate">{user?.email}</p>
                            </div>
                            
                            {/* Mobile only collections link inside dropdown */}
                            <div className="p-1 sm:hidden border-b border-[#C9A84C]/10">
                                <Link to="/collections" className="w-full text-left px-3 py-2 text-sm text-[#F5EDD6]/80 hover:bg-[#C9A84C]/10 hover:text-[#C9A84C] rounded-lg transition-colors flex items-center gap-2">
                                    <Bookmark size={14} /> My Collections
                                </Link>
                            </div>

                            <div className="p-1">
                                <button 
                                    onClick={handleLogout}
                                    className="w-full text-left px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-lg transition-colors flex items-center gap-2"
                                >
                                    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                                        <polyline points="16 17 21 12 16 7"></polyline>
                                        <line x1="21" y1="12" x2="9" y2="12"></line>
                                    </svg>
                                    Sign Out
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </nav>

            {/* MAP CONTAINER */}
            <div className="flex-1 relative">
                <Map
                    ref={mapRef}
                    initialViewState={{ longitude: 12.4964, latitude: 45.0, zoom: 3.5 }}
                    mapStyle="mapbox://styles/mapbox/dark-v11"
                    mapboxAccessToken={import.meta.env.VITE_MAPBOX_TOKEN}
                    style={{ width: '100%', height: '100%' }}
                    onMoveEnd={(e) => {
                        setMapZoom(e.target.getZoom());
                        const bounds = e.target.getBounds();
                        if (!bounds) return;
                        setMapBounds({
                            n: bounds.getNorth(),
                            s: bounds.getSouth(),
                            e: bounds.getEast(),
                            w: bounds.getWest()
                        });
                    }}
                >
                    {/* PRIMARY SELECTED MARKER */}
                    {selectedCity && (
                        <Marker longitude={selectedCity.longitude} latitude={selectedCity.latitude} anchor="bottom" style={{ zIndex: 10 }}>
                            <div className="flex flex-col items-center">
                                <div className="relative">
                                    <div className="pin-ripple"></div>
                                    <div className="pin-head" style={{ backgroundColor: '#E8C97A', boxShadow: '0 0 0 4px rgba(201,168,76,0.35), 0 0 20px rgba(201,168,76,0.5)' }}></div>
                                </div>
                                <div className="mt-2 px-2 py-0.5 text-[0.6rem] tracking-widest whitespace-nowrap rounded-sm border bg-[#C9A84C] text-[#0D1B2A] border-[#C9A84C] font-bold">
                                    {selectedCity.name}
                                </div>
                            </div>
                        </Marker>
                    )}

                    {/* DYNAMIC "GHOST" PINS FOR LOCAL LANDMARKS */}
                    {mapZoom >= 12 && dynamicLandmarks?.map((landmark: any) => (
                        <Marker key={landmark.pageid} longitude={landmark.lon} latitude={landmark.lat} anchor="center">
                            <div 
                                className="cursor-pointer group flex flex-col items-center opacity-70 hover:opacity-100 transition-opacity"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleLandmarkClick(landmark);
                                }}
                            >
                                <div className="w-3 h-3 bg-white/80 border border-[#1A2E45] rounded-full shadow-[0_0_10px_rgba(255,255,255,0.3)] group-hover:scale-125 group-hover:bg-white transition-all"></div>
                                <div className="mt-1 px-1.5 py-0.5 text-[0.55rem] tracking-widest whitespace-nowrap rounded bg-[#1A2E45]/90 text-[#F5EDD6] border border-[#F5EDD6]/20 hidden group-hover:block">
                                    {landmark.title}
                                </div>
                            </div>
                        </Marker>
                    ))}
                </Map>
                
                {/* MAP CONTROLS - Moved to Top Left on Mobile, Bottom Left on Desktop */}
                <div className="absolute top-20 left-4 md:top-auto md:bottom-8 md:left-6 z-20 flex flex-col gap-2">
                    <button 
                        onClick={handleZoomIn} 
                        className="w-9 h-9 rounded-lg bg-[#0D1B2A]/90 backdrop-blur-md border border-[#C9A84C]/15 flex justify-center items-center text-[#F5EDD6] hover:bg-[#1A2E45]/90 hover:border-[#C9A84C]/50 hover:text-[#C9A84C] transition-all shadow-lg"
                        title="Zoom In"
                    >
                        <Plus size={16} />
                    </button>
                    <button 
                        onClick={handleZoomOut} 
                        className="w-9 h-9 rounded-lg bg-[#0D1B2A]/90 backdrop-blur-md border border-[#C9A84C]/15 flex justify-center items-center text-[#F5EDD6] hover:bg-[#1A2E45]/90 hover:border-[#C9A84C]/50 hover:text-[#C9A84C] transition-all shadow-lg"
                        title="Zoom Out"
                    >
                        <Minus size={16} />
                    </button>
                    
                    <div className="h-[1px] w-9 bg-gradient-to-r from-transparent via-[#C9A84C]/30 to-transparent my-1 hidden md:block"></div>
                    
                    <button 
                        onClick={handleCenterAfroEurasia} 
                        className="w-9 h-9 rounded-lg bg-[#0D1B2A]/90 backdrop-blur-md border border-[#C9A84C]/15 justify-center items-center text-[#F5EDD6] hover:bg-[#1A2E45]/90 hover:border-[#C9A84C]/50 hover:text-[#C9A84C] transition-all shadow-lg hidden md:flex" 
                        title="Center of the Globe"
                    >
                        <Crosshair size={16} />
                    </button>
                    <button 
                        onClick={handleResetView} 
                        className="w-9 h-9 rounded-lg bg-[#0D1B2A]/90 backdrop-blur-md border border-[#C9A84C]/15 flex justify-center items-center text-[#F5EDD6] hover:bg-[#1A2E45]/90 hover:border-[#C9A84C]/50 hover:text-[#C9A84C] transition-all shadow-lg" 
                        title="Reset Regional View"
                    >
                        <Layers size={16} />
                    </button>
                </div>

                {/* ZOOM INDICATOR - Moved to Top Right on Mobile, Bottom Right on Desktop */}
                <div className="absolute top-20 right-4 md:top-auto md:bottom-6 md:right-6 z-20 flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0D1B2A]/80 border border-[#C9A84C]/15 backdrop-blur-md shadow-lg">
                    {loadingLandmarks ? (
                        <Loader2 size={12} className="animate-spin text-[#C9A84C]" />
                    ) : (
                        <Info size={12} className={mapZoom >= 12 ? "text-[#C9A84C]" : "text-[#F5EDD6]/40"} />
                    )}
                    <span className="text-[0.65rem] tracking-widest uppercase text-[#F5EDD6]/60">
                        {mapZoom >= 12 ? "Local landmarks" : "Zoom in closer"}
                    </span>
                </div>

                {/* DISCOVERY SIDEBAR - Bottom Sheet on Mobile, Right Sidebar on Desktop */}
                {selectedCity && (
                    <div className="absolute z-30 bg-[#0D1B2A]/95 backdrop-blur-xl border border-[#C9A84C]/20 flex flex-col shadow-[0_32px_80px_rgba(0,0,0,0.5)] animate-in duration-300
                        bottom-0 left-0 right-0 h-[65vh] rounded-t-3xl slide-in-from-bottom border-b-0
                        md:bottom-6 md:left-auto md:right-6 md:top-6 md:h-auto md:w-[340px] md:rounded-2xl md:slide-in-from-right md:border-b"
                    >
                        <div className="relative flex-shrink-0">
                            {/* Mobile drag-handle indicator */}
                            <div className="w-12 h-1 bg-[#F5EDD6]/20 rounded-full absolute top-3 left-1/2 -translate-x-1/2 z-20 md:hidden"></div>
                            
                            <img src={selectedCity.photo} className="w-full h-[140px] md:h-[180px] object-cover rounded-t-3xl md:rounded-t-2xl" alt={selectedCity.name} />
                            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0D1B2A]/95 to-transparent"></div>
                            
                            <div className="absolute bottom-3 left-4 right-4 z-10 flex items-end justify-between">
                                <div>
                                    <div className="text-[0.6rem] tracking-[0.15em] text-[#C9A84C]/50 uppercase mb-1 hidden md:block">
                                        {selectedCity.latitude.toFixed(4)}° N, {selectedCity.longitude.toFixed(4)}° E
                                    </div>
                                    <h2 className="font-serif text-2xl leading-none text-[#F5EDD6] drop-shadow-md">{selectedCity.name}<span className="text-base font-sans font-normal">, {selectedCity.country}</span></h2>
                                </div>
                            </div>
                            
                            <button onClick={() => setSelectedCity(null)} className="absolute top-4 right-4 w-7 h-7 rounded-full bg-[#0D1B2A]/70 flex items-center justify-center text-[#F5EDD6]/60 border border-[#C9A84C]/20 hover:text-white transition z-20 backdrop-blur-md">
                                <X size={14} />
                            </button>
                        </div>

                        <div className="p-5 flex-1 flex flex-col overflow-y-auto no-scrollbar">
                            <div className="flex gap-2 mb-4 flex-wrap flex-shrink-0">
                                <span className="text-xs px-2.5 py-1 rounded-full bg-[#C9A84C]/10 text-[#C9A84C] border border-[#C9A84C]/20 flex items-center gap-1"><Landmark size={12}/> Discovered Location</span>
                            </div>

                            <div className="h-[1px] bg-gradient-to-r from-transparent via-[#C9A84C]/30 to-transparent w-full mb-4 flex-shrink-0"></div>

                            <div className="mb-4">
                                <div className="flex items-center gap-2 mb-2 text-[#C9A84C]">
                                    <Scroll size={14} />
                                    <span className="text-xs tracking-widest uppercase text-[#F5EDD6]/40">Wikipedia Fact</span>
                                </div>
                                <p className="text-[#F5EDD6]/75 text-[0.82rem] leading-[1.7] pb-4">{selectedCity.fact}</p>
                            </div>

                            <div className="h-[1px] bg-gradient-to-r from-transparent via-[#C9A84C]/30 to-transparent w-full mb-4 mt-auto flex-shrink-0"></div>

                            {/* Save to Collection */}
                            <div className="mb-2 flex-shrink-0">
                                <label className="block text-xs tracking-widest uppercase mb-2 text-[#F5EDD6]/40">Save to Collection</label>
                                <div className="relative mb-3">
                                    <select 
                                        value={selectedCollectionId}
                                        onChange={(e) => setSelectedCollectionId(e.target.value)}
                                        className="w-full appearance-none cursor-pointer pr-8 bg-[#1A2E45]/80 border border-[#C9A84C]/25 text-[#F5EDD6] text-sm rounded-lg px-3 py-2 outline-none focus:border-[#C9A84C]"
                                    >
                                        <option value="">— Choose a collection —</option>
                                        {loadingCollections ? (
                                            <option disabled>Loading...</option>
                                        ) : (
                                            collections?.map((col: any) => (
                                                <option key={col.id} value={col.id}>
                                                    📁 {col.title}
                                                </option>
                                            ))
                                        )}
                                    </select>
                                    <ChevronDown size={14} color="rgba(201,168,76,0.5)" className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                                <button 
                                    onClick={handleSaveFact}
                                    disabled={!selectedCollectionId || saveFactMutation.isPending}
                                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-[#C9A84C] to-[#E8C97A] text-[#0D1B2A] font-bold text-xs tracking-widest uppercase rounded-lg px-4 py-3 hover:-translate-y-[1px] hover:shadow-[0_6px_20px_rgba(201,168,76,0.35)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Bookmark size={14} />
                                    {saveFactMutation.isPending ? 'Saving...' : 'Save Discovery'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}