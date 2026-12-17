
"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";

type MeetingPoint = {
  id: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  isPrimary: boolean;
};

type TutorMapItem = {
  id: string;
  name: string;
  university: string | null;
  rating: number;
  price: number | null;
  meetingPoints: MeetingPoint[];
};

type TutorMapProps = {
  tutors: TutorMapItem[];
  selectedTutorId?: string | null;
  onSelectTutor?: (tutorId: string) => void;
  onOpenTutor?: (tutorId: string) => void;
};

export default function TutorMap({
  tutors,
  selectedTutorId,
  onSelectTutor,
  onOpenTutor,
}: TutorMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  const mapRef = useRef<Leaflet.Map | null>(null);

  const markersRef = useRef<Map<string, Leaflet.Marker>>(
    new Map(),
  );

  const leafletRef =
    useRef<typeof import("leaflet") | null>(null);

  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!mapContainerRef.current) return;

      const L = await import("leaflet");

      if (cancelled || !mapContainerRef.current) return;

      leafletRef.current = L;

      if (!document.getElementById("beol-leaflet-css")) {
        const link = document.createElement("link");
        link.id = "beol-leaflet-css";
        link.rel = "stylesheet";
        link.href =
          "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";

        document.head.appendChild(link);
      }

      if (!mapRef.current) {
        const map = L.map(mapContainerRef.current, {
          zoomControl: true,
          scrollWheelZoom: true,
        });

        map.setView([-6.8898, 109.6746], 11);

        L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
          },
        ).addTo(map);

        mapRef.current = map;

        window.setTimeout(() => {
          if (!cancelled && mapRef.current === map) {
            map.invalidateSize();
          }
        }, 100);

        setMapReady(true);
      }
    }

    void initMap();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;

    if (!L || !map || !mapReady) return;

    markersRef.current.forEach((marker) => {
      marker.remove();
    });

    markersRef.current.clear();

    const points = tutors.flatMap((tutor) =>
      tutor.meetingPoints.map((point) => ({
        tutor,
        point,
      })),
    );

    if (points.length === 0) {
      map.setView([-6.8898, 109.6746], 11);
      return;
    }

    const bounds: [number, number][] = [];

    points.forEach(({ tutor, point }) => {
      const latitude = point.latitude;
      const longitude = point.longitude;

      bounds.push([latitude, longitude]);

      const markerHtml = `
        <div style="
          width:48px;
          height:58px;
          filter:drop-shadow(0 3px 5px rgba(0,0,0,.35));
        ">
          <svg
            viewBox="0 0 48 58"
            width="48"
            height="58"
            aria-hidden="true"
          >
            <path
              d="M24 2C12.4 2 3 11.4 3 23c0 15.1 21 33 21 33s21-17.9 21-33C45 11.4 35.6 2 24 2Z"
              fill="#aaa1dc"
              stroke="#fff"
              stroke-width="2"
            />
            <circle cx="24" cy="23" r="13" fill="#17161f" />
            <path
              d="M16.5 18.5c2.6-.9 5.2-.4 7.5 1.1 2.3-1.5 4.9-2 7.5-1.1v10c-2.6-.9-5.2-.4-7.5 1.1-2.3-1.5-4.9-2-7.5-1.1v-10Z"
              fill="none"
              stroke="#fff"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.7"
            />
            <path d="M24 20v9" stroke="#fff" stroke-width="1.5" />
          </svg>
        </div>
      `;

      const icon = L.divIcon({
        className: "",
        html: markerHtml,
        iconSize: [48, 58],
        iconAnchor: [24, 55],
        popupAnchor: [0, -52],
      });

      const marker = L.marker([latitude, longitude], {
        icon,
        title: `${tutor.name} — ${point.name}`,
        alt: `Titik temu ${tutor.name}`,
      }).addTo(map);

      const priceText =
        typeof tutor.price === "number"
          ? `Rp ${tutor.price.toLocaleString("id-ID")}/jam`
          : "Harga belum tersedia";

      const description =
        point.description || "Titik temu untuk sesi luring.";

      marker.bindPopup(`
        <div style="min-width:230px;font-family:Arial,sans-serif;">
          <div style="
            font-size:10px;
            text-transform:uppercase;
            letter-spacing:.12em;
            color:#777;
            margin-bottom:5px;
          ">
            TITIK TEMU
          </div>

          <div style="
            font-weight:700;
            font-size:15px;
            margin-bottom:5px;
          ">
            ${point.name}
          </div>

          <div style="
            font-size:12px;
            color:#666;
            line-height:1.5;
            margin-bottom:10px;
          ">
            ${description}
          </div>

          <div style="border-top:1px solid #eee;padding-top:9px;margin-top:9px;">
            <div style="font-weight:700;font-size:14px;">
              ${tutor.name}
            </div>

            <div style="font-size:12px;color:#666;margin-top:3px;">
              ★ ${Number(tutor.rating || 0).toFixed(1)}
              · ${priceText}
            </div>
          </div>

          <button
            type="button"
            data-tutor-id="${tutor.id}"
            style="
              width:100%;
              margin-top:12px;
              border:0;
              background:#111;
              color:white;
              padding:9px 12px;
              border-radius:8px;
              cursor:pointer;
              font-size:12px;
            "
          >
            Lihat profil tutor
          </button>

          <div style="
            margin-top:8px;
            font-size:10px;
            color:#888;
            line-height:1.4;
          ">
            Titik ini adalah lokasi pertemuan yang dipilih tutor,
            bukan alamat pribadi tutor.
          </div>
        </div>
      `);

      marker.on("click", () => {
        onSelectTutor?.(tutor.id);
      });

      marker.on("popupopen", () => {
        const popupElement = marker.getPopup()?.getElement();

        if (!popupElement) return;

        const button = popupElement.querySelector(
          `button[data-tutor-id="${tutor.id}"]`,
        );

        button?.addEventListener("click", () => {
          onOpenTutor?.(tutor.id);
        });
      });

      markersRef.current.set(`${tutor.id}-${point.id}`, marker);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else {
      map.fitBounds(bounds, {
        padding: [50, 50],
        maxZoom: 14,
      });
    }
  }, [tutors, mapReady, onOpenTutor, onSelectTutor]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !selectedTutorId) return;

    const selectedEntry = Array.from(
      markersRef.current.entries(),
    ).find(([key]) => key.startsWith(`${selectedTutorId}-`));

    if (!selectedEntry) return;

    const marker = selectedEntry[1];
    const position = marker.getLatLng();

    map.setView(
      position,
      Math.max(map.getZoom(), 14),
      { animate: true },
    );

    marker.openPopup();
  }, [selectedTutorId]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      markersRef.current.clear();
      leafletRef.current = null;
    };
  }, []);

  const totalPoints = tutors.reduce(
    (total, tutor) => total + tutor.meetingPoints.length,
    0,
  );

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
      }}
    >
      <div
        ref={mapContainerRef}
        style={{
          width: "100%",
          height: "520px",
          borderRadius: "18px",
          overflow: "hidden",
          background: "#e8e8e8",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: "16px",
          bottom: "16px",
          zIndex: 1000,
          background: "rgba(255,255,255,.96)",
          color: "#333",
          padding: "10px 13px",
          borderRadius: "10px",
          fontSize: "11px",
          lineHeight: 1.5,
          boxShadow: "0 4px 16px rgba(0,0,0,.12)",
          maxWidth: "280px",
        }}
      >
        {totalPoints > 0
          ? `${totalPoints} titik temu tersedia.`
          : "Belum ada titik temu tutor."}

        <br />

        Lokasi menunjukkan tempat pertemuan, bukan alamat pribadi
        tutor.
      </div>
    </div>
  );
}
