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

export function updateParameter(document, parameterId, value) {
  const parameter = document.parameters[parameterId];
  if (!parameter) throw new Error('Nie znaleziono parametru projektu.');
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error('Wartość parametru musi być liczbą.');
  parameter.value = numeric;
  document.updatedAt = new Date().toISOString();
  return document.features.filter(feature => feature.parameterIds.includes(parameterId));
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
