// Contact Types
export type ContactStatus = "ACTIVE" | "INACTIVE" | "LEAD" | "CUSTOMER" | "CHURNED";

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  status: ContactStatus;
  source?: string;
  companyId?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  company?: Company;
  owner?: User;
}

// Company Types
export type CompanySize = "SOLE_TRADER" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";

export interface Company {
  id: string;
  name: string;
  website?: string;
  industry?: string;
  size?: CompanySize;
  address?: string;
  city?: string;
  postcode?: string;
  country?: string;
  phone?: string;
  description?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner?: User;
  contacts?: Contact[];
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
export type UserRole = "ADMIN" | "MANAGER" | "MEMBER";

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
