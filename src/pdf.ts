import { jsPDF } from 'jspdf';
import type { QuittanceData } from './types';

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

function formatAmount(amount: number): string {
  const parts = amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return parts + ' €';
}

export function generateQuittancePDF(data: QuittanceData): void {
  const { property, month, year, deliveryDate } = data;
  const total = property.rent.loyer + property.rent.charges;
  const monthName = MONTHS[month - 1];

  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = 210;
  const marginLeft = 25;

  // Owner info (top left)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  let y = 25;
  doc.text(property.owner.companyName, marginLeft, y);
  y += 6;
  doc.text(`${property.owner.managerName} ${property.owner.managerTitle}`, marginLeft, y);
  property.owner.address.forEach(line => {
    y += 6;
    doc.text(line, marginLeft, y);
  });

  // RCS
  y += 10;
  doc.text(property.owner.rcs, marginLeft, y);

  // Tenant info (right side)
  let ty = 65;
  const rightX = pageWidth / 2 + 10;
  const rightWidth = pageWidth - rightX - marginLeft;
  const tenantLines = doc.splitTextToSize(`A ${property.tenant.companyName}`, rightWidth);
  doc.text(tenantLines, rightX, ty);
  ty += tenantLines.length * 6;
  if (property.tenant.attentionName) {
    doc.text(`A l'attention de ${property.tenant.attentionName}`, rightX, ty);
    ty += 6;
  }
  property.tenant.address.forEach(line => {
    doc.text(line, rightX, ty);
    ty += 6;
  });

  // Title (centered)
  y = Math.max(y, ty) + 20;
  doc.setFontSize(12);
  doc.text('QUITTANCE DE LOYER', pageWidth / 2, y, { align: 'center' });

  // Body text
  y += 18;
  doc.setFontSize(11);
  const bodyText = `Reçu de la ${property.tenant.companyName}, la somme de ${formatAmount(total)} lui permettant, par la présente, de s'acquitter de son loyer du mois de ${monthName} ${year}.`;
  const contentWidth = pageWidth - marginLeft * 2;
  const splitBody = doc.splitTextToSize(bodyText, contentWidth);
  doc.text(splitBody, marginLeft, y);

  // Table (simple, no borders)
  y += splitBody.length * 6 + 15;
  const labelX = marginLeft + 30;
  const valueX = labelX + 80;

  doc.text('Loyer :', labelX, y);
  doc.text(formatAmount(property.rent.loyer), valueX, y, { align: 'right' });

  y += 8;
  doc.text('Provisions sur charges :', labelX, y);
  doc.text(formatAmount(property.rent.charges), valueX, y, { align: 'right' });

  y += 8;
  doc.text('Total des sommes versées :', labelX, y);
  doc.text(formatAmount(total), valueX, y, { align: 'right' });

  // Date
  y += 28;
  const signX = pageWidth - marginLeft;
  doc.text(`Le ${deliveryDate}`, signX, y, { align: 'right' });

  // Signer name
  y += 10;
  doc.text(property.signerName, signX, y, { align: 'right' });

  // Signature image
  if (property.signatureImage) {
    try {
      doc.addImage(property.signatureImage, 'PNG', pageWidth / 2 - 15, y + 3, 30, 20);
    } catch {
      // skip
    }
  }

  // Footer
  if (property.footerText) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'italic');
    const splitFooter = doc.splitTextToSize(property.footerText, contentWidth);
    doc.text(splitFooter, marginLeft, 265);
  }

  // Save
  const ownerShort = property.owner.companyName.replace(/\s+/g, '_').toLowerCase();
  const tenantShort = property.tenant.companyName.split(' ').pop()!.toLowerCase();
  const monthPad = String(month).padStart(2, '0');
  const filename = `quittance_${ownerShort}_${tenantShort}_${monthPad}_${year}.pdf`;
  doc.save(filename);
}
