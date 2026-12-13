/** Point d'entrée : crée les états, la carte et l'interface, puis les relie. */
import 'leaflet/dist/leaflet.css';
import './styles/main.css';
import { addRings } from './domain/orchard';
import { mergeAdjacentRings } from './domain/zoneMerge';
import { t, translatePage } from './i18n';
import { MapController } from './map/mapController';
import { MapView } from './map/mapView';
import { TreeLayer } from './map/treeLayer';
import { ZoneDrawing, ZoneLayer } from './map/zoneLayer';
import { onUrlChange, readOrchardFromUrl, writeOrchardToUrl } from './persistence/urlStorage';
import { CatalogStore } from './state/catalogStore';
import { OrchardStore } from './state/orchardStore';
import { SessionStore, suggestStep, type Step } from './state/session';
import { CatalogEditor } from './ui/catalogEditor';
import { getRequired } from './ui/dom';
import { createHelpDialog } from './ui/helpDialog';
import { LibraryPanel } from './ui/libraryPanel';
import { notify } from './ui/notifications';
import { createDisableControl, createRecenterControl } from './ui/mapControls';
import { createSearchBox } from './ui/searchBox';
import { installShortcuts } from './ui/shortcuts';
import { createStepNavigation } from './ui/stepNavigation';
import { createToolbar } from './ui/toolbar';
import { TreePanel } from './ui/treePanel';
import { ZonePanel } from './ui/zonePanel';

translatePage();

// --- États -----------------------------------------------------------------

const orchard = new OrchardStore();
const session = new SessionStore();
const catalog = new CatalogStore(() =>
  notify(
    t('app.catalogNotSaved'),
    'error',
  ),
);

// --- Carte -----------------------------------------------------------------

const mapView = new MapView(getRequired('map'));
const { map } = mapView;
new ZoneLayer(map, orchard, session);
new TreeLayer(map, orchard, session);
const drawing = new ZoneDrawing(
  map,
  (ring) => {
    orchard.update((value) => addRings(value, [ring]));
    session.patch({ zoneTool: 'edit' });
  },
  (pointCount) => zonePanel.setDrawingPointCount(pointCount),
);
const mapController = new MapController(map, orchard, session, catalog, drawing);

// --- Interface ---------------------------------------------------------------

/** Change d'étape à la demande de l'utilisateur ; quitter l'étape 1 fusionne les contours adjacents. */
function goToStep(step: Step): void {
  if (session.value.step === 1 && step !== 1) orchard.update(mergeAdjacentRings);
  session.goToStep(step);
}

const zonePanel = new ZonePanel(orchard, session, drawing, createSearchBox(mapView), () => goToStep(2));
const libraryPanel = new LibraryPanel(catalog, session);
const catalogEditor = new CatalogEditor(catalog);
getRequired('step-panel').append(zonePanel.element, libraryPanel.element);
const treePanel = new TreePanel(getRequired('tree-panel'), orchard, session, catalog);
session.subscribe(({ selectedTreeId }, previous) => {
  if (selectedTreeId === previous.selectedTreeId) return;
  const tree = orchard.value.trees.find(({ id }) => id === selectedTreeId);
  if (tree) mapView.revealBeside(tree.position, treePanel.element);
});
createStepNavigation(getRequired('steps'), session, goToStep);
const openHelp = createHelpDialog();
const withAlt = createToolbar(
  getRequired('toolbar'),
  orchard,
  session,
  mapView,
  () => catalogEditor.open(),
  openHelp,
);
const recenter = createRecenterControl(mapView, orchard);
const toggleDisableMode = createDisableControl(map, orchard, session);
installShortcuts(orchard, session, drawing, mapController, {
  withAlt,
  toggleDisableMode,
  recenter,
  openHelp,
});

/** Affiche le panneau de l'étape active ; le cadastre n'est utile que pour la zone. */
function showStep(): void {
  const isZoneStep = session.value.step === 1;
  zonePanel.element.hidden = !isZoneStep;
  libraryPanel.element.hidden = isZoneStep;
  mapView.showCadastre(isZoneStep);
}
session.subscribe((value, previous) => {
  if (value.step !== previous.step) showStep();
});
showStep();

// --- Sauvegarde dans l'URL ---------------------------------------------------

/** Charge le verger contenu dans l'URL et l'affiche. */
function openOrchardFromUrl(): void {
  try {
    orchard.load(readOrchardFromUrl());
    session.goToStep(suggestStep(orchard.value));
    mapView.fitOrchard(orchard.value);
  } catch {
    notify(t('app.brokenLink'), 'error');
  }
}

openOrchardFromUrl();
// Abonné après le chargement initial : un lien illisible n'est pas effacé de l'URL.
orchard.subscribe(writeOrchardToUrl);
onUrlChange(openOrchardFromUrl);
