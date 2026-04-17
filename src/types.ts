export interface Owner {
  companyName: string;
  managerName: string;
  managerTitle: string;
  address: string[];
  rcs: string;
}

export interface Tenant {
  companyName: string;
  attentionName?: string;
  address: string[];
}

export interface RentDetails {
  loyer: number;
  charges: number;
}

export interface Property {
  id: string;
  label: string;
  owner: Owner;
  tenant: Tenant;
  rent: RentDetails;
  signerName: string;
  signatureImage?: string;
  footerText?: string;
}

export interface QuittanceData {
  property: Property;
  month: number;
  year: number;
  deliveryDate: string;
}
