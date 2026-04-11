// Contact Types
export type ContactStatus = "LEAD" | "ACTIVE" | "CUSTOMER" | "INACTIVE" | "CHURNED" | "DO_NOT_CONTACT";

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  directPhone?: string;
  jobTitle?: string;
  department?: string;
  linkedIn?: string;
  isPrimaryContact: boolean;
  isDecisionMaker: boolean;
  status: ContactStatus;
  lastContactedAt?: string;
  companyId?: string;
  createdAt: string;
  updatedAt: string;
  company?: Company;
}

// Company Types
export type CompanySize = "SOLE_TRADER" | "MICRO" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";
export type CompanyStatus = "PROSPECT" | "QUALIFIED" | "ACTIVE_CUSTOMER" | "INACTIVE" | "CHURNED" | "DO_NOT_CONTACT";
export type AnnualRevenue = "UNDER_100K" | "FROM_100K_TO_500K" | "FROM_500K_TO_1M" | "FROM_1M_TO_5M" | "FROM_5M_TO_10M" | "FROM_10M_TO_50M" | "OVER_50M";
export type LeadPriority = "HIGH" | "MEDIUM" | "LOW";

export interface Tag {
  id: string;
  name: string;
  colour: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyTag {
  id: string;
  companyId: string;
  tagId: string;
  tag: Tag;
  createdAt: string;
}

export interface Company {
  id: string;
  name: string;
  tradingName?: string;
  registrationNumber?: string;
  vatNumber?: string;
  website?: string;
  linkedIn?: string;
  industry?: string;
  annualRevenue?: AnnualRevenue;
  size?: CompanySize;
  mainPhone?: string;
  mainEmail?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  county?: string;
  postcode?: string;
  country?: string;
  status: CompanyStatus;
  leadPriority?: LeadPriority;
  source?: string;
  description?: string;
  ecommercePlatforms: string[];
  currentCouriers: string[];
  competitorPricing?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner?: User;
  contacts?: Contact[];
  tags?: CompanyTag[];
  _count?: {
    contacts?: number;
    deals?: number;
  };
}

// Deal Types
export interface PipelineStage {
  id: string;
  name: string;
  order: number;
  colour: string;
  isWon: boolean;
  isLost: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Deal {
  id: string;
  title: string;
  value?: number;
  weeklyRevenue?: number;
  weeklyMargin?: number;
  parcelsPerWeek?: number;
  marginPerShipment?: number;
  googleFolderUrl?: string;
  offerNotes?: string;
  currency: string;
  probability?: number;
  expectedCloseDate?: string;
  closedAt?: string;
  description?: string;
  stageId: string;
  ownerId: string;
  companyId?: string;
  createdAt: string;
  updatedAt: string;
  stage?: PipelineStage;
  owner?: User;
  company?: Company;
  contacts?: Contact[];
}

// Activity Types
export type ActivityType = "CALL" | "EMAIL" | "MEETING" | "TASK" | "NOTE" | "FOLLOW_UP";

export interface Activity {
  id: string;
  type: ActivityType;
  subject: string;
  description?: string;
  dueDate?: string;
  completedAt?: string;
  ownerId: string;
  contactId?: string;
  companyId?: string;
  dealId?: string;
  createdAt: string;
  updatedAt: string;
  owner?: User;
  contact?: Contact;
  company?: Company;
  deal?: Deal;
}

// Note Types
export interface Note {
  id: string;
  content: string;
  authorId: string;
  contactId?: string;
  companyId?: string;
  dealId?: string;
  createdAt: string;
  updatedAt: string;
  author?: User;
  contact?: Contact;
  company?: Company;
  deal?: Deal;
}

// User Types
export type UserRole = "ADMIN" | "MANAGER" | "MEMBER" | "SALES";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatar?: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

// Dashboard Types
export interface DashboardStats {
  totalContacts: number;
  totalCompanies: number;
  totalDeals: number;
  totalDealValue: string;
  dealsByStage: Array<{
    stageId: string;
    stageName: string;
    count: number;
  }>;
  recentActivities: Activity[];
  upcomingActivities: Activity[];
}
