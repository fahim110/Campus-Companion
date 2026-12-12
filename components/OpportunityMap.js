
"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function OpportunityMap({
  opportunities = [],
  center = [23.7808, 90.4255],
}) {
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);

  // Initialize the map once and clean it up when the component unmounts.
  useEffect(() => {
    const mapElement = mapElementRef.current;

    if (!mapElement || mapRef.current) return;

    const map = L.map(mapElement).setView(
      [23.7808, 90.4255],
      12
    );

    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }
    ).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    return () => {
      markersLayer.clearLayers();

      map.remove();

      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Update the map center when the user selects a location.
  useEffect(() => {
    const map = mapRef.current;

    if (!map || !Array.isArray(center)) return;

    const latitude = Number(center[0]);
    const longitude = Number(center[1]);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return;
    }

    map.setView([latitude, longitude], 13);
  }, [center]);

  // Update opportunity markers when the opportunity list changes.
  useEffect(() => {
    const markersLayer = markersLayerRef.current;

    if (!markersLayer) return;

    markersLayer.clearLayers();

    opportunities.forEach((item) => {
      if (
        item.latitude === null ||
        item.longitude === null ||
        item.latitude === undefined ||
        item.longitude === undefined
      ) {
        return;
      }

      const latitude = Number(item.latitude);
      const longitude = Number(item.longitude);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        return;
      }

      const popupContent = document.createElement("div");
      popupContent.style.minWidth = "180px";

      const title = document.createElement("strong");
      title.textContent = item.title || "Untitled opportunity";

      const organization = document.createElement("p");
      organization.textContent = item.organizationName || "";
      organization.style.marginTop = "6px";
      organization.style.fontSize = "14px";

      popupContent.appendChild(title);
      popupContent.appendChild(organization);

      if (item.locationName) {
        const location = document.createElement("p");
        location.textContent = item.locationName;
        location.style.marginTop = "4px";
        location.style.fontSize = "12px";

        popupContent.appendChild(location);
      }

      const link = document.createElement("a");
      link.href = `/opportunities/${item.id}`;
      link.textContent = "View Opportunity";
      link.style.display = "inline-block";
      link.style.marginTop = "8px";
      link.style.color = "#2563eb";
      link.style.fontWeight = "600";

      popupContent.appendChild(link);

      L.circleMarker([latitude, longitude], {
        radius: 9,
        color: "#1d4ed8",
        fillColor: "#3b82f6",
        fillOpacity: 0.85,
      })
        .bindPopup(popupContent)
        .addTo(markersLayer);
    });
  }, [opportunities]);

  return (
    <div
      ref={mapElementRef}
      className="h-[450px] w-full overflow-hidden rounded-xl border"
    />
  );
}
