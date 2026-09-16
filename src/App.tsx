import React, { useState, useEffect } from 'react';
import { MapComponent } from './components/MapComponent';
import { Sidebar } from './components/Sidebar';
import type { CustomRoute, CustomMarker } from './components/Sidebar';
import { SearchBox } from './components/SearchBox';
import { validateAndSanitizeRoutes, sanitizeText, sanitizeColor } from './utils/security';

// Haversine formula to calculate path distance in kilometers
const calculateDistance = (path: [number, number][]): number => {
  if (path.length < 2) return 0;
  let totalDist = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [lat1, lon1] = path[i];
    const [lat2, lon2] = path[i + 1];
    
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
        
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    totalDist += R * c;
  }
  return totalDist;
};

export const App: React.FC = () => {
  // App-wide state
  const [activeTool, setActiveTool] = useState<'navigate' | 'draw' | 'marker'>('navigate');
  const [currentPath, setCurrentPath] = useState<[number, number][]>([]);
  const [markers, setMarkers] = useState<CustomMarker[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<CustomRoute[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  
  // Customization styling state
  const [strokeColor, setStrokeColor] = useState('#6366f1'); // default indigo
  const [strokeWidth, setStrokeWidth] = useState(5);

  // Map panning & zoom coordination state
  const [flyToCoords, setFlyToCoords] = useState<[number, number] | null>(null);
  const [fitBoundsPath, setFitBoundsPath] = useState<[number, number][] | null>(null);

  // Modal input state for placing pins
  const [pendingMarkerCoords, setPendingMarkerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [markerName, setMarkerName] = useState('');
  const [markerNotes, setMarkerNotes] = useState('');

  // Load saved routes from LocalStorage on mount with schema validation
  useEffect(() => {
    try {
      const stored = localStorage.getItem('geodrawer_routes');
      if (stored) {
        const parsed = JSON.parse(stored);
        const validated = validateAndSanitizeRoutes(parsed);
        setSavedRoutes(validated);
      }
    } catch (e) {
      console.error('Failed to load saved routes from localStorage:', e);
    }
  }, []);

  // Sync saved routes list to LocalStorage
  const saveToLocalStorage = (routes: CustomRoute[]) => {
    try {
      localStorage.setItem('geodrawer_routes', JSON.stringify(routes));
    } catch (e) {
      console.error('Failed to save routes to localStorage:', e);
    }
  };

  // Search autocomplete selection handler
  const handleSelectLocation = (lat: number, lon: number) => {
    setFlyToCoords([lat, lon]);
  };

  // Click to draw path point
  const handleAddPathPoint = (lat: number, lng: number) => {
    setCurrentPath((prev) => [...prev, [lat, lng]]);
  };

  // Click map in marker mode
  const handleAddMarkerClick = (lat: number, lng: number) => {
    setPendingMarkerCoords({ lat, lng });
  };

  // Confirm and create marker with input sanitization
  const handleConfirmAddMarker = () => {
    const cleanName = sanitizeText(markerName, 100);
    if (!pendingMarkerCoords || !cleanName) return;

    const newMarker: CustomMarker = {
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 9),
      lat: pendingMarkerCoords.lat,
      lng: pendingMarkerCoords.lng,
      name: cleanName,
      notes: markerNotes.trim() ? sanitizeText(markerNotes, 500) : undefined,
      color: sanitizeColor(strokeColor),
    };

    setMarkers((prev) => [...prev, newMarker]);
    setPendingMarkerCoords(null);
    setMarkerName('');
    setMarkerNotes('');
  };

  // Cancel placing marker
  const handleCancelAddMarker = () => {
    setPendingMarkerCoords(null);
    setMarkerName('');
    setMarkerNotes('');
  };

  // Undo point
  const handleUndoPoint = () => {
    setCurrentPath((prev) => prev.slice(0, -1));
  };

  // Clear path drawing
  const handleClearCurrentPath = () => {
    setCurrentPath([]);
  };

  // Save active path + markers to local library
  const handleSaveRoute = (name: string, notes: string) => {
    const cleanName = sanitizeText(name, 100);
    if (!cleanName) return;
    const cleanNotes = notes.trim() ? sanitizeText(notes, 500) : undefined;
    const safeColor = sanitizeColor(strokeColor);
    const totalDistance = calculateDistance(currentPath);

    if (selectedRouteId) {
      // Update existing route in-place
      const updated = savedRoutes.map((route) => {
        if (route.id === selectedRouteId) {
          return {
            ...route,
            name: cleanName,
            notes: cleanNotes,
            path: currentPath,
            markers: markers,
            color: safeColor,
            width: strokeWidth,
            distance: totalDistance,
          };
        }
        return route;
      });
      setSavedRoutes(updated);
      saveToLocalStorage(updated);
    } else {
      // Create and prepend new route
      const newRoute: CustomRoute = {
        id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 9),
        name: cleanName,
        notes: cleanNotes,
        path: currentPath,
        markers: markers,
        color: safeColor,
        width: strokeWidth,
        distance: totalDistance,
        createdAt: new Date().toISOString(),
      };
      const updated = [newRoute, ...savedRoutes];
      setSavedRoutes(updated);
      saveToLocalStorage(updated);
    }

    // Reset layout
    setCurrentPath([]);
    setMarkers([]);
    setSelectedRouteId(null);
  };

  // Select route from sidebar library to display and edit
  const handleSelectRoute = (routeId: string) => {
    const route = savedRoutes.find((r) => r.id === routeId);
    if (!route) return;

    setSelectedRouteId(route.id);
    setCurrentPath(route.path);
    setMarkers(route.markers);
    setStrokeColor(sanitizeColor(route.color));
    setStrokeWidth(route.width);

    // Zoom the map to fit the route path or the single marker location
    if (route.path.length > 0) {
      setFitBoundsPath(route.path);
    } else if (route.markers.length > 0) {
      setFlyToCoords([route.markers[0].lat, route.markers[0].lng]);
    }
  };

  // Delete saved route from library
  const handleDeleteRoute = (routeId: string) => {
    const updated = savedRoutes.filter((r) => r.id !== routeId);
    setSavedRoutes(updated);
    saveToLocalStorage(updated);

    if (selectedRouteId === routeId) {
      setSelectedRouteId(null);
      setCurrentPath([]);
      setMarkers([]);
    }
  };

  // Import routes list with validation and sanitization
  const handleImportRoutes = (routes: CustomRoute[]) => {
    const validated = validateAndSanitizeRoutes(routes);
    if (validated.length === 0) return;

    // Merge imported routes, preventing key duplicates
    const existingIds = new Set(savedRoutes.map((r) => r.id));
    const cleanImported = validated.map((route) => {
      if (existingIds.has(route.id)) {
        return {
          ...route,
          id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 9),
        };
      }
      return route;
    });

    const updated = [...cleanImported, ...savedRoutes];
    setSavedRoutes(updated);
    saveToLocalStorage(updated);
  };

  // Trigger print sheet
  const handlePrint = () => {
    window.print();
  };

  const currentDistance = calculateDistance(currentPath);

  return (
    <div className="app-container">
      {/* Search Input Box */}
      <SearchBox onSelectLocation={handleSelectLocation} />

      {/* Floating Control Sidebar */}
      <Sidebar
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        strokeColor={strokeColor}
        setStrokeColor={setStrokeColor}
        strokeWidth={strokeWidth}
        setStrokeWidth={setStrokeWidth}
        currentPath={currentPath}
        undoLastPoint={handleUndoPoint}
        clearCurrentPath={handleClearCurrentPath}
        markers={markers}
        savedRoutes={savedRoutes}
        onSaveRoute={handleSaveRoute}
        onSelectRoute={handleSelectRoute}
        onDeleteRoute={handleDeleteRoute}
        selectedRouteId={selectedRouteId}
        onImportRoutes={handleImportRoutes}
        onPrint={handlePrint}
        distance={currentDistance}
      />

      {/* Interactive Map Engine */}
      <div className="map-wrapper">
        <MapComponent
          activeTool={activeTool}
          currentPath={currentPath}
          onAddPathPoint={handleAddPathPoint}
          markers={markers}
          onAddMarkerClick={handleAddMarkerClick}
          strokeColor={strokeColor}
          strokeWidth={strokeWidth}
          flyToCoords={flyToCoords}
          fitBoundsPath={fitBoundsPath}
          onClearFlyTo={() => setFlyToCoords(null)}
          onClearFitBounds={() => setFitBoundsPath(null)}
        />
      </div>

      {/* Drawing Mode floating visual banner */}
      {activeTool !== 'navigate' && (
        <div className="instruction-banner">
          <div className="instruction-pulse" />
          <span>
            {activeTool === 'draw'
              ? 'Click map to draw path. Click "Undo" to delete points.'
              : 'Click map to drop marker. Add label name in popup.'}
          </span>
        </div>
      )}

      {/* Custom Marker Details Form Modal */}
      {pendingMarkerCoords && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Drop Map Pin</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label className="style-label" style={{ marginBottom: '6px' }}>Pin Name</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Bakery Shop, Start Point"
                  value={markerName}
                  onChange={(e) => setMarkerName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="style-label" style={{ marginBottom: '6px' }}>Notes</label>
                <textarea
                  className="input-field textarea-field"
                  placeholder="e.g. Take left turn after this shop..."
                  value={markerNotes}
                  onChange={(e) => setMarkerNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="modal-btn cancel" onClick={handleCancelAddMarker}>
                Cancel
              </button>
              <button
                className="modal-btn confirm"
                onClick={handleConfirmAddMarker}
                disabled={!markerName.trim()}
              >
                Place Pin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default App;
