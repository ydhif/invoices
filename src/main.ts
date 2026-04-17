import './style.css';
import { loadProperties, saveProperties, saveProperty, deleteProperty } from './config';
import { generateQuittancePDF } from './pdf';
import type { Property } from './types';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidDataUrl(s: unknown): s is string {
  return typeof s === 'string'
    && /^data:image\/(png|jpe?g);base64,[A-Za-z0-9+/=]+$/.test(s)
    && s.length < 2_000_000;
}

function isValidProperty(v: unknown): v is Property {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, any>;
  const strArr = (a: unknown) => Array.isArray(a) && a.every(x => typeof x === 'string');
  return typeof p.id === 'string'
    && typeof p.label === 'string'
    && p.owner && typeof p.owner === 'object'
    && typeof p.owner.companyName === 'string'
    && typeof p.owner.managerName === 'string'
    && typeof p.owner.managerTitle === 'string'
    && typeof p.owner.rcs === 'string'
    && strArr(p.owner.address)
    && p.tenant && typeof p.tenant === 'object'
    && typeof p.tenant.companyName === 'string'
    && (p.tenant.attentionName === undefined || typeof p.tenant.attentionName === 'string')
    && strArr(p.tenant.address)
    && p.rent && typeof p.rent === 'object'
    && typeof p.rent.loyer === 'number' && Number.isFinite(p.rent.loyer)
    && typeof p.rent.charges === 'number' && Number.isFinite(p.rent.charges)
    && typeof p.signerName === 'string'
    && (p.signatureImage === undefined || isValidDataUrl(p.signatureImage))
    && (p.footerText === undefined || typeof p.footerText === 'string');
}

let currentTab: 'generate' | 'manage' = 'generate';
let selectedPropertyId: string | null = null;
let editingProperty: Property | null = null;

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

function todayFormatted(): string {
  const d = new Date();
  const day = d.getDate();
  const month = MONTHS[d.getMonth()].toLowerCase();
  return `${day} ${month} ${d.getFullYear()}`;
}

function render() {
  const app = document.querySelector<HTMLDivElement>('#app')!;
  const properties = loadProperties();

  if (!selectedPropertyId && properties.length > 0) {
    selectedPropertyId = properties[0].id;
  }

  const now = new Date();

  app.innerHTML = `
    <header>
      <h1>Quittances de Loyer - SCI</h1>
      <p>Generateur de quittances professionnelles</p>
    </header>

    <div class="tabs">
      <button class="tab ${currentTab === 'generate' ? 'active' : ''}" data-tab="generate">Generer</button>
      <button class="tab ${currentTab === 'manage' ? 'active' : ''}" data-tab="manage">Biens</button>
    </div>

    <div id="tab-content">
      ${currentTab === 'generate' ? renderGenerateTab(properties, now) : renderManageTab(properties)}
    </div>
  `;

  bindEvents();
}

function renderGenerateTab(properties: Property[], now: Date): string {
  if (properties.length === 0) {
    return `<div class="card"><p>Aucun bien configure. Allez dans l'onglet <strong>Biens</strong> pour en ajouter un.</p></div>`;
  }

  return `
    <div class="card">
      <h2>Selectionner un bien</h2>
      <div class="property-list">
        ${properties.map(p => `
          <div class="property-item ${selectedPropertyId === p.id ? 'selected' : ''}" data-select="${escapeHtml(p.id)}">
            <div class="info">
              <div>
                <div class="label">${escapeHtml(p.label)}</div>
                <div class="details">${escapeHtml(p.tenant.companyName)} - ${p.rent.loyer + p.rent.charges}EUR/mois</div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="card">
      <h2>Generer une quittance</h2>
      <div class="generate-section">
        <div class="form-group">
          <label for="month">Mois</label>
          <select id="month">
            ${MONTHS.map((m, i) => `<option value="${i + 1}" ${i + 1 === now.getMonth() + 1 ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="year">Annee</label>
          <input type="number" id="year" value="${now.getFullYear()}" min="2020" max="2040">
        </div>
        <div class="form-group">
          <label for="delivery-date">Date du document</label>
          <input type="text" id="delivery-date" value="${todayFormatted()}" placeholder="5 mars 2026">
        </div>
        <button class="btn btn-primary" id="btn-generate">Telecharger le PDF</button>
      </div>
    </div>
  `;
}

function renderManageTab(properties: Property[]): string {
  return `
    <div class="card">
      <h2>Mes biens</h2>
      <div class="property-list">
        ${properties.map(p => `
          <div class="property-item">
            <div class="info">
              <div>
                <div class="label">${escapeHtml(p.label)}</div>
                <div class="details">${escapeHtml(p.tenant.companyName)} - ${p.rent.loyer + p.rent.charges}EUR/mois</div>
              </div>
            </div>
            <div class="item-actions">
              <button class="btn btn-secondary btn-sm" data-duplicate="${escapeHtml(p.id)}">Dupliquer</button>
              <button class="btn btn-secondary btn-sm" data-edit="${escapeHtml(p.id)}">Modifier</button>
              <button class="btn btn-danger btn-sm" data-delete="${escapeHtml(p.id)}">Supprimer</button>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="btn-add">Ajouter un bien</button>
      </div>
    </div>

    <div class="card">
      <h2>Sauvegarde</h2>
      <div class="actions" style="justify-content:flex-start">
        <button class="btn btn-secondary" id="btn-export">Exporter (JSON)</button>
        <label class="btn btn-secondary" for="btn-import" style="cursor:pointer">Importer (JSON)</label>
        <input type="file" id="btn-import" accept=".json" style="display:none">
      </div>
    </div>

    ${editingProperty ? renderEditForm(editingProperty) : ''}
  `;
}

function renderEditForm(prop: Property): string {
  return `
    <div class="card" id="edit-form">
      <h2>${prop.id.startsWith('prop-') ? 'Nouveau' : 'Modifier le'} bien</h2>
      <div class="form-grid">
        <div class="form-group full-width">
          <label for="prop-label">Nom / Label</label>
          <input type="text" id="prop-label" value="${escapeHtml(prop.label)}">
        </div>

        <div class="form-group full-width"><label>Proprietaire / SCI</label></div>
        <div class="form-group">
          <label for="owner-company">Raison sociale</label>
          <input type="text" id="owner-company" value="${escapeHtml(prop.owner.companyName)}">
        </div>
        <div class="form-group">
          <label for="owner-manager">Nom du gerant</label>
          <input type="text" id="owner-manager" value="${escapeHtml(prop.owner.managerName)}">
        </div>
        <div class="form-group">
          <label for="owner-title">Titre (gerant, president...)</label>
          <input type="text" id="owner-title" value="${escapeHtml(prop.owner.managerTitle)}">
        </div>
        <div class="form-group">
          <label for="owner-rcs">RCS</label>
          <input type="text" id="owner-rcs" value="${escapeHtml(prop.owner.rcs)}">
        </div>
        <div class="form-group full-width">
          <label for="owner-address">Adresse (separer par |)</label>
          <input type="text" id="owner-address" value="${escapeHtml(prop.owner.address.join(' | '))}">
        </div>

        <div class="form-group full-width"><label>Locataire</label></div>
        <div class="form-group">
          <label for="tenant-company">Raison sociale</label>
          <input type="text" id="tenant-company" value="${escapeHtml(prop.tenant.companyName)}">
        </div>
        <div class="form-group">
          <label for="tenant-attention">A l'attention de</label>
          <input type="text" id="tenant-attention" value="${escapeHtml(prop.tenant.attentionName || '')}">
        </div>
        <div class="form-group full-width">
          <label for="tenant-address">Adresse (separer par |)</label>
          <input type="text" id="tenant-address" value="${escapeHtml(prop.tenant.address.join(' | '))}">
        </div>

        <div class="form-group">
          <label for="rent-loyer">Loyer (EUR)</label>
          <input type="number" id="rent-loyer" value="${prop.rent.loyer}" min="0">
        </div>
        <div class="form-group">
          <label for="rent-charges">Charges (EUR)</label>
          <input type="number" id="rent-charges" value="${prop.rent.charges}" min="0">
        </div>

        <div class="form-group">
          <label for="signer-name">Nom du signataire</label>
          <input type="text" id="signer-name" value="${escapeHtml(prop.signerName)}">
        </div>

        <div class="form-group full-width">
          <label for="footer-text">Mention legale (optionnel)</label>
          <textarea id="footer-text" rows="2">${escapeHtml(prop.footerText || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <label for="signature-upload">Signature (image PNG/JPG)</label>
          <div class="signature-upload-area">
            ${prop.signatureImage && isValidDataUrl(prop.signatureImage) ? `<img src="${escapeHtml(prop.signatureImage)}" class="signature-preview" alt="Signature">` : '<p class="signature-placeholder">Aucune signature</p>'}
            <div style="display:flex;gap:8px;margin-top:8px">
              <input type="file" id="signature-upload" accept="image/png,image/jpeg" style="font-size:0.85rem">
              ${prop.signatureImage ? '<button class="btn btn-danger btn-sm" id="btn-remove-signature">Supprimer</button>' : ''}
            </div>
          </div>
        </div>
      </div>
      <div class="actions">
        <button class="btn btn-secondary" id="btn-cancel">Annuler</button>
        <button class="btn btn-primary" id="btn-save">Enregistrer</button>
      </div>
    </div>
  `;
}

function emptyProperty(): Property {
  return {
    id: 'prop-' + Date.now(),
    label: '',
    owner: { companyName: '', managerName: '', managerTitle: 'gérante', address: [''], rcs: '' },
    tenant: { companyName: '', address: [''] },
    rent: { loyer: 0, charges: 0 },
    signerName: '',
  };
}

function bindEvents() {
  // Tabs
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentTab = (tab as HTMLElement).dataset.tab as 'generate' | 'manage';
      editingProperty = null;
      render();
    });
  });

  // Select property
  document.querySelectorAll('[data-select]').forEach(el => {
    el.addEventListener('click', () => {
      selectedPropertyId = (el as HTMLElement).dataset.select!;
      render();
    });
  });

  // Generate PDF
  document.getElementById('btn-generate')?.addEventListener('click', () => {
    const property = loadProperties().find(p => p.id === selectedPropertyId);
    if (!property) return;

    const month = parseInt((document.getElementById('month') as HTMLSelectElement).value);
    const year = parseInt((document.getElementById('year') as HTMLInputElement).value);
    const deliveryDate = (document.getElementById('delivery-date') as HTMLInputElement).value;

    generateQuittancePDF({ property, month, year, deliveryDate });
  });

  // Edit
  document.querySelectorAll('[data-edit]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = (el as HTMLElement).dataset.edit!;
      editingProperty = { ...loadProperties().find(p => p.id === id)! };
      render();
      document.getElementById('edit-form')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Duplicate
  document.querySelectorAll('[data-duplicate]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = (el as HTMLElement).dataset.duplicate!;
      const source = loadProperties().find(p => p.id === id)!;
      saveProperty({ ...source, id: 'prop-' + Date.now(), label: source.label + ' (copie)' });
      render();
    });
  });

  // Delete
  document.querySelectorAll('[data-delete]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = (el as HTMLElement).dataset.delete!;
      if (confirm('Supprimer ce bien ?')) {
        deleteProperty(id);
        if (selectedPropertyId === id) selectedPropertyId = null;
        render();
      }
    });
  });

  // Add
  document.getElementById('btn-add')?.addEventListener('click', () => {
    editingProperty = emptyProperty();
    render();
    document.getElementById('edit-form')?.scrollIntoView({ behavior: 'smooth' });
  });

  // Export
  document.getElementById('btn-export')?.addEventListener('click', () => {
    const data = JSON.stringify(loadProperties(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'biens.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  // Import
  document.getElementById('btn-import')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 10_000_000) {
      alert('Fichier trop volumineux');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        if (!Array.isArray(parsed) || !parsed.every(isValidProperty)) {
          alert('Fichier JSON invalide: schema incorrect');
          return;
        }
        saveProperties(parsed);
        render();
      } catch {
        alert('Fichier JSON invalide');
      }
    };
    reader.readAsText(file);
  });

  // Cancel edit
  document.getElementById('btn-cancel')?.addEventListener('click', () => {
    editingProperty = null;
    render();
  });

  // Save
  document.getElementById('btn-save')?.addEventListener('click', () => {
    if (!editingProperty) return;

    const prop: Property = {
      id: editingProperty.id,
      label: (document.getElementById('prop-label') as HTMLInputElement).value,
      owner: {
        companyName: (document.getElementById('owner-company') as HTMLInputElement).value,
        managerName: (document.getElementById('owner-manager') as HTMLInputElement).value,
        managerTitle: (document.getElementById('owner-title') as HTMLInputElement).value,
        rcs: (document.getElementById('owner-rcs') as HTMLInputElement).value,
        address: (document.getElementById('owner-address') as HTMLInputElement).value.split('|').map(s => s.trim()),
      },
      tenant: {
        companyName: (document.getElementById('tenant-company') as HTMLInputElement).value,
        attentionName: (document.getElementById('tenant-attention') as HTMLInputElement).value || undefined,
        address: (document.getElementById('tenant-address') as HTMLInputElement).value.split('|').map(s => s.trim()),
      },
      rent: {
        loyer: parseFloat((document.getElementById('rent-loyer') as HTMLInputElement).value) || 0,
        charges: parseFloat((document.getElementById('rent-charges') as HTMLInputElement).value) || 0,
      },
      signerName: (document.getElementById('signer-name') as HTMLInputElement).value,
      signatureImage: editingProperty.signatureImage,
      footerText: (document.getElementById('footer-text') as HTMLTextAreaElement).value || undefined,
    };

    saveProperty(prop);
    editingProperty = null;
    render();
  });

  // Signature upload
  document.getElementById('signature-upload')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file || !editingProperty) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      alert('Seuls les fichiers PNG et JPEG sont acceptes');
      return;
    }
    if (file.size > 1_500_000) {
      alert('Image trop volumineuse (max ~1.5 Mo)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      if (!isValidDataUrl(result)) {
        alert('Image invalide');
        return;
      }
      editingProperty!.signatureImage = result;
      render();
    };
    reader.readAsDataURL(file);
  });

  // Remove signature
  document.getElementById('btn-remove-signature')?.addEventListener('click', () => {
    if (!editingProperty) return;
    editingProperty.signatureImage = undefined;
    render();
  });
}

render();
