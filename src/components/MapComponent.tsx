import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import type { CustomMarker } from './Sidebar';
import { sanitizeColor } from '../utils/security';

// Use bundled Leaflet marker icons rather than external CDN assets
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
});

interface MapComponentProps {
  activeTool: 'navigate' | 'draw' | 'marker';
  currentPath: [number, number][];
  onAddPathPoint: (lat: number, lng: number) => void;
  markers: CustomMarker[];
  onAddMarkerClick: (lat: number, lng: number) => void;
  strokeColor: string;
  strokeWidth: number;
  flyToCoords: [number, number] | null;
  fitBoundsPath: [number, number][] | null;
  onClearFlyTo: () => void;
  onClearFitBounds: () => void;
}

// Custom Leaflet DivIcon for pins with color sanitization
const createMarkerIcon = (color: string) => {
  const safeColor = sanitizeColor(color);
  return new L.DivIcon({
    className: 'custom-div-icon',
    html: `<div class="marker-pin" style="background-color: ${safeColor};"></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

// Map events handler component
const MapEvents: React.FC<{
  activeTool: 'navigate' | 'draw' | 'marker';
  onAddPathPoint: (lat: number, lng: number) => void;
  onAddMarkerClick: (lat: number, lng: number) => void;
}> = ({ activeTool, onAddPathPoint, onAddMarkerClick }) => {
  useMapEvents({
    click(e) {
      const { lat, lng } = e.latlng;
      if (activeTool === 'draw') {
        onAddPathPoint(lat, lng);
      } else if (activeTool === 'marker') {
        onAddMarkerClick(lat, lng);
      }
    },
  });
  return null;
};

// Map controller for handling flyTo and fitBounds operations
const MapController: React.FC<{
  flyToCoords: [number, number] | null;
  fitBoundsPath: [number, number][] | null;
  onClearFlyTo: () => void;
  onClearFitBounds: () => void;
}> = ({ flyToCoords, fitBoundsPath, onClearFlyTo, onClearFitBounds }) => {
  const map = useMap();

  useEffect(() => {
    if (flyToCoords) {
      map.flyTo(flyToCoords, 16, {
        animate: true,
        duration: 1.5,
      });
      onClearFlyTo();
    }
  }, [flyToCoords, map, onClearFlyTo]);

  useEffect(() => {
    if (fitBoundsPath && fitBoundsPath.length > 0) {
      const bounds = L.latLngBounds(fitBoundsPath);
      map.fitBounds(bounds, { 
        padding: [80, 80],
        maxZoom: 16,
        animate: true,
        duration: 1.5,
      });
      onClearFitBounds();
    }
  }, [fitBoundsPath, map, onClearFitBounds]);

  return null;
};

export const MapComponent: React.FC<MapComponentProps> = ({
  activeTool,
  currentPath,
  onAddPathPoint,
  markers,
  onAddMarkerClick,
  strokeColor,
  strokeWidth,
  flyToCoords,
  fitBoundsPath,
  onClearFlyTo,
  onClearFitBounds,
}) => {
  const defaultCenter: [number, number] = [40.7128, -74.0060]; // New York City
  const defaultZoom = 13;

  return (
    <div className="map-container">
      <MapContainer
        center={defaultCenter}
        zoom={defaultZoom}
        className="map-container"
        zoomControl={false} // Disable standard controls to place custom ones
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        
        {/* Custom zoom controls styled nicely and aligned right */}
        <div className="leaflet-top leaflet-right">
          <div className="leaflet-control-zoom leaflet-bar leaflet-control">
            <a
              className="leaflet-control-zoom-in"
              href="#"
              title="Zoom in"
              role="button"
              aria-label="Zoom in"
              onClick={(e) => {
                e.preventDefault();
                const container = document.querySelector('.leaflet-container');
                if (container) {
                  const mapInstance = (container as any)._leaflet_map;
                  if (mapInstance) mapInstance.zoomIn();
                }
              }}
            >
              +
            </a>
            <a
              className="leaflet-control-zoom-out"
              href="#"
              title="Zoom out"
              role="button"
              aria-label="Zoom out"
              onClick={(e) => {
                e.preventDefault();
                const container = document.querySelector('.leaflet-container');
                if (container) {
                  const mapInstance = (container as any)._leaflet_map;
                  if (mapInstance) mapInstance.zoomOut();
                }
              }}
            >
              -
            </a>
          </div>
        </div>

        {/* Render current drawing path */}
        {currentPath.length > 0 && (
          <Polyline
            positions={currentPath}
            pathOptions={{
              color: strokeColor,
              weight: strokeWidth,
              opacity: 0.85,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
        )}

        {/* Small vertex dots for path to show where clicks were made */}
        {activeTool === 'draw' &&
          currentPath.map((point, index) => {
            const safeStroke = sanitizeColor(strokeColor);
            return (
              <Marker
                key={`vertex-${index}`}
                position={point}
                icon={
                  new L.DivIcon({
                    className: 'vertex-dot-icon',
                    html: `<div style="
                      width: 10px;
                      height: 10px;
                      background-color: ${safeStroke};
                      border: 2px solid white;
                      border-radius: 50%;
                      transform: translate(-3px, -3px);
                      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
                    "></div>`,
                    iconSize: [10, 10],
                    iconAnchor: [5, 5],
                  })
                }
              />
            );
          })}

        {/* Render markers */}
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            position={[marker.lat, marker.lng]}
            icon={createMarkerIcon(marker.color)}
          >
            <Popup>
              <div>
                <h4>{marker.name}</h4>
                {marker.notes && <p>{marker.notes}</p>}
                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  Lat: {Number.isFinite(marker.lat) ? marker.lat.toFixed(5) : marker.lat}, Lng: {Number.isFinite(marker.lng) ? marker.lng.toFixed(5) : marker.lng}
                </span>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Map state/action handlers */}
        <MapEvents
          activeTool={activeTool}
          onAddPathPoint={onAddPathPoint}
          onAddMarkerClick={onAddMarkerClick}
        />
        
        <MapController
          flyToCoords={flyToCoords}
          fitBoundsPath={fitBoundsPath}
          onClearFlyTo={onClearFlyTo}
          onClearFitBounds={onClearFitBounds}
        />
      </MapContainer>
    </div>
  );
};
