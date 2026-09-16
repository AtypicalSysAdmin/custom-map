import React, { useState, useRef } from 'react';
import { 
  Navigation, 
  PenTool, 
  MapPin, 
  RotateCcw, 
  Trash2, 
  Save, 
  FileDown, 
  FileUp, 
  Printer, 
  Menu,
  ChevronLeft,
  Route,
  Info
} from 'lucide-react';
import { validateAndSanitizeRoutes } from '../utils/security';

export interface CustomMarker {
  id: string;
  lat: number;
  lng: number;
  name: string;
  notes?: string;
  color: string;
}

export interface CustomRoute {
  id: string;
  name: string;
  notes?: string;
  path: [number, number][];
  markers: CustomMarker[];
  color: string;
  width: number;
  distance: number;
  createdAt: string;
}

interface SidebarProps {
  activeTool: 'navigate' | 'draw' | 'marker';
  setActiveTool: (tool: 'navigate' | 'draw' | 'marker') => void;
  strokeColor: string;
  setStrokeColor: (color: string) => void;
  strokeWidth: number;
  setStrokeWidth: (width: number) => void;
  currentPath: [number, number][];
  undoLastPoint: () => void;
  clearCurrentPath: () => void;
  markers: CustomMarker[];
  savedRoutes: CustomRoute[];
  onSaveRoute: (name: string, notes: string) => void;
  onSelectRoute: (routeId: string) => void;
  onDeleteRoute: (routeId: string) => void;
  selectedRouteId: string | null;
  onImportRoutes: (routes: CustomRoute[]) => void;
  onPrint: () => void;
  distance: number;
}

const PRESET_COLORS = [
  '#6366f1', // Indigo
  '#ef4444', // Red
  '#22c55e', // Green
  '#3b82f6', // Blue
  '#f59e0b', // Amber/Orange
  '#ec4899', // Pink
  '#a855f7', // Purple
  '#06b6d4', // Cyan
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTool,
  setActiveTool,
  strokeColor,
  setStrokeColor,
  strokeWidth,
  setStrokeWidth,
  currentPath,
  undoLastPoint,
  clearCurrentPath,
  markers,
  savedRoutes,
  onSaveRoute,
  onSelectRoute,
  onDeleteRoute,
  selectedRouteId,
  onImportRoutes,
  onPrint,
  distance,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [routeNotes, setRouteNotes] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim()) return;
    onSaveRoute(routeName, routeNotes);
    setRouteName('');
    setRouteNotes('');
  };

  const handleExport = () => {
    if (savedRoutes.length === 0) {
      alert('No saved routes to export.');
      return;
    }
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(savedRoutes, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `custom-map-routes-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reject files larger than 5 MB
    const MAX_FILE_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      alert('File too large. Maximum supported import size is 5MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const rawContent = event.target?.result as string;
        const parsed = JSON.parse(rawContent);
        const validRoutes = validateAndSanitizeRoutes(parsed);

        if (validRoutes.length > 0) {
          onImportRoutes(validRoutes);
          alert(`Successfully imported ${validRoutes.length} valid route(s)!`);
        } else {
          alert('No valid route data found in file. Please ensure the file contains valid GeoDrawer routes.');
        }
      } catch (err) {
        console.error('Failed to parse route JSON:', err);
        alert('Failed to parse file. Make sure it is a valid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset file input
  };

  return (
    <>
      {/* Floating Menu Toggle Button for Collapsed State */}
      {isCollapsed && (
        <button 
          className="sidebar-toggle" 
          onClick={() => setIsCollapsed(false)}
          title="Open Control Panel"
        >
          <Menu size={20} />
        </button>
      )}

      <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <h1>
            <Route size={22} className="text-indigo-400" />
            <span>GeoDrawer</span>
          </h1>
          <button 
            className="clear-search-btn" 
            onClick={() => setIsCollapsed(true)}
            title="Collapse Sidebar"
          >
            <ChevronLeft size={20} />
          </button>
        </div>

        <div className="sidebar-content">
          {/* Navigation & Tools Selection */}
          <div className="sidebar-section">
            <span className="section-title">Select Mode</span>
            <div className="tool-grid">
              <button
                className={`tool-btn ${activeTool === 'navigate' ? 'active' : ''}`}
                onClick={() => setActiveTool('navigate')}
                title="Pan and Zoom the Map"
              >
                <Navigation size={20} />
                <span>Navigate</span>
              </button>
              <button
                className={`tool-btn ${activeTool === 'draw' ? 'active' : ''}`}
                onClick={() => setActiveTool('draw')}
                title="Click map to draw routes"
              >
                <PenTool size={20} />
                <span>Draw Path</span>
              </button>
              <button
                className={`tool-btn ${activeTool === 'marker' ? 'active' : ''}`}
                onClick={() => setActiveTool('marker')}
                title="Click map to place labeled pins"
              >
                <MapPin size={20} />
                <span>Pin Marker</span>
              </button>
            </div>
          </div>

          {/* Drawing Tool Settings */}
          {activeTool === 'draw' && (
            <div className="sidebar-section">
              <span className="section-title">Drawing Settings</span>
              
              <div className="style-control-group">
                {/* Preset Colors & Color Picker */}
                <div>
                  <span className="style-label">Line Color</span>
                  <div className="color-swatches">
                    {PRESET_COLORS.map(color => (
                      <div
                        key={color}
                        className={`color-swatch ${strokeColor === color ? 'active' : ''}`}
                        style={{ backgroundColor: color }}
                        onClick={() => setStrokeColor(color)}
                      />
                    ))}
                    {/* Custom Color Input */}
                    <div className={`custom-color-picker-wrapper ${!PRESET_COLORS.includes(strokeColor) ? 'active' : ''}`}>
                      <input
                        type="color"
                        className="custom-color-picker"
                        value={strokeColor}
                        onChange={(e) => setStrokeColor(e.target.value)}
                        title="Custom Color"
                      />
                    </div>
                  </div>
                </div>

                {/* Line Thickness */}
                <div>
                  <span className="style-label">
                    <span>Line Width</span>
                    <span>{strokeWidth}px</span>
                  </span>
                  <input
                    type="range"
                    min="2"
                    max="12"
                    step="1"
                    className="slider-input"
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
                  />
                </div>
              </div>

              {/* Drawing Toolbar Actions */}
              <div className="toolbar-actions">
                <button
                  className="action-btn"
                  onClick={undoLastPoint}
                  disabled={currentPath.length === 0}
                  title="Undo last point"
                >
                  <RotateCcw size={14} />
                  <span>Undo Point</span>
                </button>
                <button
                  className="action-btn danger"
                  onClick={clearCurrentPath}
                  disabled={currentPath.length === 0}
                  title="Clear drawing"
                >
                  <Trash2 size={14} />
                  <span>Clear Path</span>
                </button>
              </div>
            </div>
          )}

          {/* Marker Management */}
          {activeTool === 'marker' && (
            <div className="sidebar-section">
              <span className="section-title">Marker Mode</span>
              <div className="route-info-card">
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <Info size={16} style={{ color: 'var(--primary)', marginTop: '2px', flexShrink: 0 }} />
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    Click anywhere on the map to drop a location pin. You'll be prompted to enter a name and notes for the pin.
                  </p>
                </div>
                <div style={{ fontSize: '12px', fontWeight: 600 }}>
                  Active pins on map: <span style={{ color: 'var(--primary)' }}>{markers.length}</span>
                </div>
              </div>
            </div>
          )}

          {/* Save Route Card */}
          {(currentPath.length > 0 || markers.length > 0) && (
            <div className="sidebar-section">
              <span className="section-title">Save Design</span>
              <form onSubmit={handleSave} className="route-info-card">
                <div className="stats-grid">
                  <div className="stat-item">
                    <span className="stat-label">Total Distance</span>
                    <span className="stat-value">{distance.toFixed(2)} km</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">Miles</span>
                    <span className="stat-value">{(distance * 0.621371).toFixed(2)} mi</span>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Route/Map Name (e.g. Morning Jog)"
                  className="input-field"
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  required
                />

                <textarea
                  placeholder="Notes or Description (optional)"
                  className="input-field textarea-field"
                  value={routeNotes}
                  onChange={(e) => setRouteNotes(e.target.value)}
                />

                <button
                  type="submit"
                  className="save-btn"
                  disabled={!routeName.trim()}
                >
                  <Save size={16} />
                  <span>Save to Library</span>
                </button>
              </form>
            </div>
          )}

          {/* Saved Routes List */}
          <div className="sidebar-section">
            <span className="section-title">Saved Library ({savedRoutes.length})</span>
            {savedRoutes.length === 0 ? (
              <div className="empty-state">
                No routes saved yet. Select "Draw Path" to start creating.
              </div>
            ) : (
              <div className="routes-list">
                {savedRoutes.map((route) => (
                  <div
                    key={route.id}
                    className={`route-item ${selectedRouteId === route.id ? 'selected' : ''}`}
                    onClick={() => onSelectRoute(route.id)}
                  >
                    <div className="route-meta">
                      <span className="route-name" title={route.name}>{route.name}</span>
                      <span className="route-details">
                        <span>{route.distance.toFixed(2)} km</span>
                        <span>•</span>
                        <span>{route.markers.length} pin(s)</span>
                      </span>
                    </div>
                    <button
                      className="delete-route-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRoute(route.id);
                      }}
                      title="Delete route"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Import/Export & Print Footer */}
        <div className="sidebar-footer">
          <button className="footer-btn" onClick={handleImportClick} title="Import routes JSON">
            <FileUp size={16} />
            <span>Import</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden-file-input"
          />
          <button 
            className="footer-btn" 
            onClick={handleExport} 
            title="Backup all routes to JSON"
            disabled={savedRoutes.length === 0}
          >
            <FileDown size={16} />
            <span>Export</span>
          </button>
          <button className="footer-btn" onClick={onPrint} title="Print current map view">
            <Printer size={16} />
            <span>Print Map</span>
          </button>
        </div>
      </div>
    </>
  );
};
