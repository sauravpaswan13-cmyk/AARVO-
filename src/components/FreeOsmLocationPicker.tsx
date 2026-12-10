import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import { haptics } from '../utils/haptics';

export interface OsmLatLng {
  lat: number;
  lng: number;
}

export interface OsmPlaceSuggestion {
  label: string;
  sublabel: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  lat: number;
  lng: number;
}

interface FreeOsmLocationPickerProps {
  center: OsmLatLng;
  pinPosition: OsmLatLng;
  zoom: number;
  hasLockedPin: boolean;
  searchQuery: string;
  isGeocoding: boolean;
  isDetectingLocation: boolean;
  onSearchQueryChange: (q: string) => void;
  onSubmitSearch: () => void;
  onSelectSuggestion: (suggestion: OsmPlaceSuggestion) => void;
  onPinMoved: (lat: number, lng: number) => void;
  onRequestCurrentLocation: () => void;
}

function createDeliveryPinIcon() {
  return L.divIcon({
    className: '',
    html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;">
      <div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:#FF5722;border:3px solid #FFFFFF;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;">
        <div style="width:8px;height:8px;border-radius:50%;background:#FFFFFF;transform:rotate(45deg);"></div>
      </div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const FreeOsmLocationPicker: React.FC<FreeOsmLocationPickerProps> = ({
  center,
  pinPosition,
  zoom,
  hasLockedPin,
  searchQuery,
  isGeocoding,
  isDetectingLocation,
  onSearchQueryChange,
  onSubmitSearch,
  onSelectSuggestion,
  onPinMoved,
  onRequestCurrentLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPinMovedRef = useRef(onPinMoved);
  onPinMovedRef.current = onPinMoved;

  const [suggestions, setSuggestions] = useState<OsmPlaceSuggestion[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);

  // Initialize Leaflet OpenStreetMap once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom: zoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      haptics.light();
      onPinMovedRef.current(ev.latlng.lat, ev.latlng.lng);
    });

    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Sync pin & camera smoothly whenever GPS / search / click updates coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (hasLockedPin) {
      if (!markerRef.current) {
        const marker = L.marker([pinPosition.lat, pinPosition.lng], {
          icon: createDeliveryPinIcon(),
          draggable: true,
        }).addTo(map);
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          haptics.light();
          onPinMovedRef.current(pos.lat, pos.lng);
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng([pinPosition.lat, pinPosition.lng]);
      }
      map.setView([center.lat, center.lng], zoom, { animate: true });
    }
  }, [center.lat, center.lng, pinPosition.lat, pinPosition.lng, zoom, hasLockedPin]);

  // Free live area/street autocomplete via Photon (Komoot OpenStreetMap)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setIsSearchingPlaces(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingPlaces(true);
      try {
        const url = new URL('https://photon.komoot.io/api/');
        url.searchParams.set('q', `${q} India`);
        url.searchParams.set('limit', '5');
        url.searchParams.set('lang', 'en');
        url.searchParams.set('lat', '20.5937');
        url.searchParams.set('lon', '78.9629');
        const res = await fetch(url.toString(), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const data = (await res.json().catch(() => null)) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: Record<string, string | undefined>;
          }>;
        } | null;

        const mapped: OsmPlaceSuggestion[] = (data?.features || [])
          .map((feat): OsmPlaceSuggestion | null => {
            const coords = feat.geometry?.coordinates;
            const p = feat.properties || {};
            if (!coords || coords.length < 2) return null;
            const lng = Number(coords[0]);
            const lat = Number(coords[1]);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

            const name = String(p.name || p.street || p.locality || '').trim();
            const district = String(p.district || p.suburb || '').trim();
            const city = String(p.city || p.county || p.town || p.village || '').trim();
            const state = String(p.state || '').trim();
            const postalCode = String(p.postcode || '').replace(/\D/g, '').slice(0, 6);
            const line1 = [p.housenumber, p.street || name, district]
              .filter(Boolean)
              .join(', ')
              .trim();
            const sublabel = [district, city, state, postalCode].filter(Boolean).join(', ');

            return {
              label: name || line1 || sublabel || 'Selected Location',
              sublabel: sublabel || state || 'India',
              line1: line1 || name || city,
              city,
              state,
              postalCode,
              lat,
              lng,
            };
          })
          .filter((item): item is OsmPlaceSuggestion => item !== null);

        setSuggestions(mapped);
      } catch {
        // ignore abort/network error cleanly
      } finally {
        setIsSearchingPlaces(false);
      }
    }, 260);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setSuggestions([]);
                  onSubmitSearch();
                }
              }}
              placeholder="Search area, street, landmark or city..."
              className="w-full text-xs pl-8 pr-7 py-2 rounded-xl bg-white dark:bg-[#211A17] border border-orange-200/80 dark:border-stone-700 text-slate-900 dark:text-white outline-none focus:border-[#FF5722]"
            />
            {isSearchingPlaces && (
              <Loader2 className="w-3.5 h-3.5 text-[#FF5722] animate-spin absolute right-2.5" />
            )}
          </div>
          <button
            type="button"
            disabled={isGeocoding}
            onClick={() => {
              setSuggestions([]);
              onSubmitSearch();
            }}
            className="px-3 py-2 rounded-xl bg-[#FF5722] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            {isGeocoding ? '…' : 'Find'}
          </button>
        </div>

        {suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1 z-[1100] bg-white dark:bg-[#211A17] rounded-xl border border-orange-200 dark:border-stone-700 shadow-xl divide-y divide-orange-100/70 dark:divide-stone-800 max-h-44 overflow-y-auto">
            {suggestions.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lng}-${idx}`}
                type="button"
                onClick={() => {
                  haptics.selection();
                  setSuggestions([]);
                  onSearchQueryChange(item.label);
                  onSelectSuggestion(item);
                }}
                className="w-full px-3 py-2 text-left hover:bg-orange-50 dark:hover:bg-stone-800 flex items-start gap-2 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#FF5722] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                    {item.label}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {item.sublabel}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative w-full h-52 sm:h-60 rounded-2xl overflow-hidden border border-orange-200/80 dark:border-stone-700 bg-stone-100 dark:bg-stone-900">
        <div ref={containerRef} className="w-full h-full z-0" />

        <div className="pointer-events-none absolute top-2 left-11 z-[500] px-2.5 py-1 rounded-lg bg-white/95 dark:bg-[#211A17]/95 border border-orange-200/70 dark:border-stone-700 shadow-xs text-[10px] font-bold text-slate-700 dark:text-slate-200">
          Tap map or drag pin to lock delivery spot
        </div>

        <button
          type="button"
          disabled={isDetectingLocation}
          onClick={onRequestCurrentLocation}
          className="absolute bottom-2.5 right-2.5 z-[500] px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#211A17]/95 border border-orange-200 dark:border-stone-700 shadow-md text-[11px] font-black text-[#FF5722] flex items-center gap-1.5 hover:bg-orange-50 cursor-pointer"
        >
          {isDetectingLocation ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5" />
          )}
          <span>{isDetectingLocation ? 'Locating…' : 'Use Current Location'}</span>
        </button>
      </div>
    </div>
  );
};
