/**
 * Export du verger en PNG.
 *
 * L'image est redessinée sur un canvas plutôt que capturée à l'écran : elle
 * contient tout le verger, sans les boutons, avec une résolution indépendante
 * de la fenêtre.
 */
import L from 'leaflet';
import {
  KEPT_COLOR,
  RATING_COLORS,
  CROWN_FILL_OPACITY,
  RATING_LABELS,
  STATUS_LABELS,
  treeAppearance,
  type TreeAppearance,
  ZONE_COLOR,
} from '../domain/appearance';
import { contentPositions, metersPerPixel } from '../domain/geo';
import { treeDetails } from '../domain/orchard';
import { assessTrees } from '../domain/spacing';
import type { Orchard, Ring, Tree } from '../domain/types';
import { LANGUAGE } from '../i18n';
import { IGN_ATTRIBUTION, MAX_TILE_ZOOM, type TileSource } from '../map/tileSources';
import { fetchWithRetry } from '../services/http';

const TILE_SIZE = 256;
/** Plus grande dimension de la carte dans l'image. */
const MAP_SIZE = 2400;
const MAX_ZOOM = 23;
const PADDING = 100;
/** Largeur minimale, pour que la légende tienne toujours. */
const MIN_WIDTH = 1500;
const MIN_HEIGHT = 900;
const FOOTER_HEIGHT = 130;
const FONT = 'system-ui, "Segoe UI", sans-serif';

/** Correspondance entre les coordonnées géographiques et les pixels de l'image. */
interface Frame {
  readonly zoom: number;
  readonly width: number;
  readonly height: number;
  /** Coin haut gauche, en pixels Web Mercator au zoom choisi. */
  readonly origin: L.Point;
  readonly latitude: number;
}

export interface PngResult {
  readonly blob: Blob;
  /** Nombre de tuiles du fond qui n'ont pas pu être chargées. */
  readonly missingTiles: number;
}

/** @param visibleArea surface exportée si le verger est vide. */
export async function exportPng(
  orchard: Orchard,
  source: TileSource,
  visibleArea: L.LatLngBounds,
): Promise<PngResult> {
  const positions = contentPositions(orchard.zone, orchard.trees);
  const bounds = positions.length
    ? L.latLngBounds(positions.map(({ lat, lng }) => [lat, lng]))
    : visibleArea;
  const frame = createFrame(bounds);

  const canvas = document.createElement('canvas');
  canvas.width = frame.width;
  canvas.height = frame.height + FOOTER_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponible');

  context.fillStyle = '#e5e9e4';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const missingTiles = await drawTiles(context, frame, source);
  orchard.zone.forEach((ring) => drawRing(context, frame, ring));
  drawTrees(context, frame, orchard.trees);
  drawFooter(context, frame);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error("L'image n'a pas pu être créée");
  return { blob, missingTiles };
}

/** Choisit le zoom (non entier) qui fait tenir la surface dans l'image. */
function createFrame(bounds: L.LatLngBounds): Frame {
  const northWest = bounds.getNorthWest();
  const southEast = bounds.getSouthEast();
  const sizeAtZoom0 = project(southEast, 0).subtract(project(northWest, 0));
  const largestSide = Math.max(sizeAtZoom0.x, sizeAtZoom0.y, Number.EPSILON);
  const zoom = Math.min(MAX_ZOOM, Math.log2((MAP_SIZE - 2 * PADDING) / largestSide));

  const contentSize = sizeAtZoom0.multiplyBy(2 ** zoom);
  const width = Math.ceil(Math.max(MIN_WIDTH, contentSize.x + 2 * PADDING));
  const height = Math.ceil(Math.max(MIN_HEIGHT, contentSize.y + 2 * PADDING));
  const center = project(northWest, zoom).add(contentSize.divideBy(2));
  return {
    zoom,
    width,
    height,
    origin: center.subtract(L.point(width / 2, height / 2)),
    latitude: bounds.getCenter().lat,
  };
}

function project(position: L.LatLngExpression, zoom: number): L.Point {
  return L.CRS.EPSG3857.latLngToPoint(L.latLng(position), zoom);
}

function toPixel(frame: Frame, position: L.LatLngExpression): L.Point {
  return project(position, frame.zoom).subtract(frame.origin);
}

/** Dessine le fond et renvoie le nombre de tuiles manquantes. */
async function drawTiles(
  context: CanvasRenderingContext2D,
  frame: Frame,
  source: TileSource,
): Promise<number> {
  const tileZoom = Math.max(0, Math.min(MAX_TILE_ZOOM, Math.ceil(frame.zoom)));
  const size = TILE_SIZE * 2 ** (frame.zoom - tileZoom);
  const tiles: Promise<boolean>[] = [];
  for (let x = Math.floor(frame.origin.x / size); x * size < frame.origin.x + frame.width; x++) {
    for (let y = Math.floor(frame.origin.y / size); y * size < frame.origin.y + frame.height; y++) {
      const left = x * size - frame.origin.x;
      const top = y * size - frame.origin.y;
      const url = L.Util.template(source.url, { x, y, z: tileZoom });
      tiles.push(
        loadTile(url).then(
          (image) => {
            // Un léger débordement évite les lignes claires entre les tuiles.
            context.drawImage(image, left, top, size + 0.5, size + 0.5);
            return true;
          },
          () => false,
        ),
      );
    }
  }
  return (await Promise.all(tiles)).filter((isLoaded) => !isLoaded).length;
}

async function loadTile(url: string): Promise<ImageBitmap> {
  return createImageBitmap(await fetchWithRetry(url, (response) => response.blob()));
}

function drawRing(context: CanvasRenderingContext2D, frame: Frame, ring: Ring): void {
  context.beginPath();
  ring.forEach((position) => {
    const { x, y } = toPixel(frame, position);
    context.lineTo(x, y);
  });
  context.closePath();
  context.lineWidth = 6;
  context.strokeStyle = ZONE_COLOR;
  context.stroke();
}

function drawTrees(
  context: CanvasRenderingContext2D,
  frame: Frame,
  trees: readonly Tree[],
): void {
  const assessments = assessTrees(trees);
  // Les plus grands d'abord, pour ne pas cacher les petits.
  const sorted = [...trees].sort((a, b) => b.diameter - a.diameter);
  const shapes = sorted.map((tree) => ({
    tree,
    center: toPixel(frame, tree.position),
    radius: tree.diameter / 2 / metersPerPixel(tree.position.lat, frame.zoom),
  }));

  for (const { tree, center, radius } of shapes) {
    const appearance = treeAppearance(tree, assessments.get(tree.id)?.rating);
    drawCrown(context, center, radius, appearance);
  }
  // Les noms sont dessinés en dernier, au-dessus de toutes les ramures.
  for (const { tree, center, radius } of shapes) {
    const fontSize = Math.min(24, Math.max(12, radius / 3.5));
    const lineHeight = fontSize * 1.2;
    const lines = [tree.species, ...treeDetails(tree)];
    context.globalAlpha = treeAppearance(tree, undefined).opacity;
    const top = center.y - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => {
      context.font = `${index === 0 ? 700 : 500} ${fontSize}px ${FONT}`;
      drawOutlinedText(context, line, center.x, top + index * lineHeight);
    });
  }
  context.globalAlpha = 1;
}

function drawCrown(
  context: CanvasRenderingContext2D,
  center: { x: number; y: number },
  radius: number,
  { color, opacity, dashed }: TreeAppearance,
): void {
  context.save();
  context.beginPath();
  context.arc(center.x, center.y, radius, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.globalAlpha = opacity * CROWN_FILL_OPACITY;
  context.fill();
  context.globalAlpha = opacity;
  context.setLineDash(dashed ? [12, 9] : []);
  context.lineWidth = 4;
  context.strokeStyle = color;
  context.stroke();
  context.restore();
}

function drawOutlinedText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
): void {
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.lineWidth = 5;
  context.strokeStyle = 'rgb(0 0 0 / 70%)';
  context.strokeText(text, x, y);
  context.fillStyle = '#ffffff';
  context.fillText(text, x, y);
}

/** Bandeau du bas : légende, échelle, nord et source du fond. */
function drawFooter(context: CanvasRenderingContext2D, frame: Frame): void {
  const top = frame.height;
  context.fillStyle = '#ffffff';
  context.fillRect(0, top, frame.width, FOOTER_HEIGHT);
  drawLegend(context, top);
  drawScale(context, frame, top);
}

function drawLegend(context: CanvasRenderingContext2D, top: number): void {
  const entries = [
    [
      { label: RATING_LABELS.tooClose, color: RATING_COLORS.tooClose, dashed: false },
      { label: RATING_LABELS.good, color: RATING_COLORS.good, dashed: false },
      { label: RATING_LABELS.wide, color: RATING_COLORS.wide, dashed: false },
    ],
    [
      { label: STATUS_LABELS.kept, color: KEPT_COLOR, dashed: false },
      { label: STATUS_LABELS.removable, color: KEPT_COLOR, dashed: true },
    ],
  ];
  context.font = `500 22px ${FONT}`;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  entries.forEach((row, rowIndex) => {
    const y = top + 42 + rowIndex * 46;
    let x = 45;
    for (const { label, color, dashed } of row) {
      drawCrown(context, { x, y }, 13, { color, opacity: 1, dashed });
      context.fillStyle = '#1d2a20';
      context.fillText(label, x + 24, y);
      x += 24 + context.measureText(label).width + 50;
    }
  });
}

function drawScale(context: CanvasRenderingContext2D, frame: Frame, top: number): void {
  const pixelSize = metersPerPixel(frame.latitude, frame.zoom);
  const lengths = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000, 20_000, 100_000, 500_000];
  // Plus grande longueur « ronde » qui tient dans 220 pixels.
  const length = lengths.findLast((meters) => meters / pixelSize <= 220) ?? 1;
  const barWidth = length / pixelSize;
  const right = frame.width - 100;
  const y = top + 52;

  context.strokeStyle = '#1d2a20';
  context.fillStyle = '#1d2a20';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(right - barWidth, y - 10);
  context.lineTo(right - barWidth, y);
  context.lineTo(right, y);
  context.lineTo(right, y - 10);
  context.stroke();

  context.textAlign = 'center';
  const label = length >= 1000 ? `${length / 1000} km` : `${length} m`;
  context.fillText(label, right - barWidth / 2, y - 22);

  // Flèche du nord.
  const arrowX = frame.width - 48;
  context.beginPath();
  context.moveTo(arrowX, top + 16);
  context.lineTo(arrowX + 13, top + 50);
  context.lineTo(arrowX, top + 42);
  context.lineTo(arrowX - 13, top + 50);
  context.closePath();
  context.fill();
  context.fillText('N', arrowX, top + 68);

  context.font = `400 18px ${FONT}`;
  context.textAlign = 'right';
  const date = new Date().toLocaleDateString(LANGUAGE, { dateStyle: 'medium' });
  context.fillText(`${IGN_ATTRIBUTION} – ${date}`, frame.width - 100, top + 100);
}
