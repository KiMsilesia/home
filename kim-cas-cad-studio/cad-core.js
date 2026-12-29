const clone = value => JSON.parse(JSON.stringify(value));
const makeId = prefix => prefix + '-' + globalThis.crypto.randomUUID();

export function createCadDocument(name = 'Nowy projekt KiM') {
  return {
    schema: 'kim-cad-document',
    schemaVersion: 1,
    id: makeId('doc'),
    name,
    units: 'mm',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    parameters: {},
    components: [{ id: makeId('component'), name: 'Komponent 1', kind: 'part', featureIds: [] }],
    features: [],
    joints: [],
    metadata: { application: 'KiM CAS & CAD Studio', modelKernel: 'Open CASCADE' }
  };
}

export function addParameter(document, { id, name, value, unit = 'mm' }) {
  if (!Number.isFinite(Number(value))) throw new Error('Wartość parametru musi być liczbą.');
  const key = id || makeId('param');
  document.parameters[key] = { id: key, name, value: Number(value), unit };
  document.updatedAt = new Date().toISOString();
  return key;
}

export function addFeature(document, feature) {
  const component = document.components[0];
  const entry = {
    id: makeId('feature'),
    type: feature.type,
    name: feature.name,
    componentId: feature.componentId || component.id,
    dependsOn: [...(feature.dependsOn || [])],
    parameterIds: [...(feature.parameterIds || [])],
    definition: clone(feature.definition || {}),
    result: clone(feature.result || {}),
    status: 'valid',
    createdAt: new Date().toISOString()
  };
  document.features.push(entry);
  const owner = document.components.find(item => item.id === entry.componentId);
  if (owner) owner.featureIds.push(entry.id);
  document.updatedAt = new Date().toISOString();
  return entry;
}

export function getFeatureRebuildOrder(document) {
  const byId = new Map(document.features.map(feature => [feature.id, feature]));
  const state = new Map(), ordered = [];
  function visit(feature) {
    const mark = state.get(feature.id);
    if (mark === 'visiting') throw new Error('Wykryto cykl zależności w historii operacji.');
    if (mark === 'done') return;
    state.set(feature.id, 'visiting');
    for (const id of feature.dependsOn || []) {
      const dependency = byId.get(id);
      if (!dependency) throw new Error('Brak zależnej cechy: ' + id);
      visit(dependency);
    }
    state.set(feature.id, 'done');
    ordered.push(feature);
  }
  document.features.forEach(visit);
  return ordered;
}

export function markFeatureDirty(document, featureId) {
  const dirty = new Set([featureId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const feature of document.features) {
      if (!dirty.has(feature.id) && (feature.dependsOn || []).some(id => dirty.has(id))) {
        dirty.add(feature.id); changed = true;
      }
    }
  }
  for (const feature of document.features) if (dirty.has(feature.id)) {
    feature.status = 'dirty'; feature.error = null;
  }
  return document.features.filter(feature => dirty.has(feature.id));
}

export function updateParameter(document, parameterId, value) {
  const parameter = document.parameters[parameterId];
  if (!parameter) throw new Error('Nie znaleziono parametru projektu.');
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error('Wartość parametru musi być liczbą.');
  parameter.value = numeric;
  document.updatedAt = new Date().toISOString();
  const affected = document.features.filter(feature => feature.parameterIds.includes(parameterId));
  const dirty = new Set();
  for (const feature of affected) for (const item of markFeatureDirty(document, feature.id)) dirty.add(item.id);
  return document.features.filter(feature => dirty.has(feature.id));
}

export function validateCadDocument(document) {
  if (!document || document.schema !== 'kim-cad-document' || document.schemaVersion !== 1) {
    throw new Error('Nieobsługiwany format projektu KiM CAD.');
  }
  if (!Array.isArray(document.features) || !Array.isArray(document.components) || !document.parameters) {
    throw new Error('Plik projektu jest niekompletny.');
  }
  const ids = new Set();
  for (const feature of document.features) {
    if (!feature.id || ids.has(feature.id)) throw new Error('Historia zawiera brakujące lub powtórzone ID cechy.');
    ids.add(feature.id);
    for (const dependency of feature.dependsOn || []) {
      if (!document.features.some(candidate => candidate.id === dependency)) {
        throw new Error('Cechа ' + feature.name + ' wskazuje nieistniejącą zależność.');
      }
    }
  }
  getFeatureRebuildOrder(document);
  for (const [id, parameter] of Object.entries(document.parameters)) {
    if (parameter.id !== id || !Number.isFinite(Number(parameter.value))) throw new Error('Nieprawidłowy parametr: ' + id);
  }
  return true;
}

export function serializeCadDocument(document) {
  validateCadDocument(document);
  return JSON.stringify(document, null, 2);
}

export function parseCadDocument(source) {
  const document = JSON.parse(source);
  validateCadDocument(document);
  return document;
}
