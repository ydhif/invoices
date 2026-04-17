import type { Property } from './types';

const STORAGE_KEY = 'invoice2-properties';

const DEFAULT_PROPERTIES: Property[] = [
  {
    id: 'example-sci',
    label: 'SCI Exemple - Ville',
    owner: {
      companyName: 'SCI EXEMPLE',
      managerName: 'John Doe',
      managerTitle: 'gérant',
      address: ['1 rue de l\'Exemple', '75000 PARIS'],
      rcs: 'RCS PARIS 000000000',
    },
    tenant: {
      companyName: 'SARL LOCATAIRE EXEMPLE',
      attentionName: 'Jane Doe',
      address: ['2 avenue du Locataire', '75001 PARIS'],
    },
    rent: {
      loyer: 1000,
      charges: 0,
    },
    signerName: 'John Doe',
  },
];

export function loadProperties(): Property[] {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return [...DEFAULT_PROPERTIES];
    }
  }
  return [...DEFAULT_PROPERTIES];
}

export function saveProperties(properties: Property[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(properties));
}

export function saveProperty(property: Property): void {
  const properties = loadProperties();
  const index = properties.findIndex(p => p.id === property.id);
  if (index >= 0) {
    properties[index] = property;
  } else {
    properties.push(property);
  }
  saveProperties(properties);
}

export function deleteProperty(id: string): void {
  const properties = loadProperties().filter(p => p.id !== id);
  saveProperties(properties);
}
