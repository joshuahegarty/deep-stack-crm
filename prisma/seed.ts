import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";
import "dotenv/config";

const connectionString = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL || "";
const adapter = new PrismaPg(connectionString);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Starting database seed...");

  // Delete existing data in order (respect foreign keys)
  await prisma.note.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.companyTag.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.pipelineStage.deleteMany();
  await prisma.user.deleteMany();

  console.log("Cleared existing data");

  // Create pipeline stages
  const stages = await Promise.all([
    prisma.pipelineStage.create({
      data: {
        name: "Inbound / New Lead",
        order: 1,
        colour: "#ec4899",
        probability: 5,
        isDefault: true,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "First Contact Attempted",
        order: 2,
        colour: "#f97316",
        probability: 10,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Further Contact Attempted",
        order: 3,
        colour: "#f59e0b",
        probability: 15,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Qualified Lead",
        order: 4,
        colour: "#eab308",
        probability: 25,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Pricing Required",
        order: 5,
        colour: "#84cc16",
        probability: 35,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Pricing Sent",
        order: 6,
        colour: "#22c55e",
        probability: 45,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Follow-Up",
        order: 7,
        colour: "#14b8a6",
        probability: 50,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Active Follow-Up",
        order: 8,
        colour: "#06b6d4",
        probability: 55,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Demo Booked",
        order: 9,
        colour: "#3b82f6",
        probability: 65,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Demo Completed",
        order: 10,
        colour: "#6366f1",
        probability: 75,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Account Form Sent",
        order: 11,
        colour: "#8b5cf6",
        probability: 85,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Assigned to Onboarding",
        order: 12,
        colour: "#a855f7",
        probability: 90,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Go Live",
        order: 13,
        colour: "#10b981",
        probability: 100,
        isDefault: false,
        isWon: true,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Lost",
        order: 14,
        colour: "#6b7280",
        probability: 0,
        isDefault: false,
        isWon: false,
        isLost: true,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Long Term Revisit",
        order: 15,
        colour: "#64748b",
        probability: 10,
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
  ]);

  console.log("Created pipeline stages:", stages.length);

  // Create admin user
  const adminPasswordHash = await hash("password123", 10);
  const adminUser = await prisma.user.create({
    data: {
      email: "admin@deepcrm.com",
      name: "Admin User",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  console.log("Created admin user:", adminUser.email);

  // Create manager user
  const managerPasswordHash = await hash("password123", 10);
  const managerUser = await prisma.user.create({
    data: {
      email: "manager@deepcrm.com",
      name: "Ross Jermy",
      passwordHash: managerPasswordHash,
      role: "MANAGER",
    },
  });

  console.log("Created manager user:", managerUser.email);

  // Create sales rep users (MEMBER role)
  const rep1PasswordHash = await hash("password123", 10);
  const salesRep1 = await prisma.user.create({
    data: {
      email: "sarah@deepcrm.com",
      name: "Sarah Mitchell",
      passwordHash: rep1PasswordHash,
      role: "MEMBER",
    },
  });

  const rep2PasswordHash = await hash("password123", 10);
  const salesRep2 = await prisma.user.create({
    data: {
      email: "james@deepcrm.com",
      name: "James Cooper",
      passwordHash: rep2PasswordHash,
      role: "MEMBER",
    },
  });

  console.log("Created sales reps:", salesRep1.email, salesRep2.email);

  // Create tags
  const tags = await Promise.all([
    prisma.tag.create({ data: { name: "High Volume", colour: "#ef4444" } }),
    prisma.tag.create({ data: { name: "Enterprise", colour: "#8b5cf6" } }),
    prisma.tag.create({ data: { name: "Ecommerce", colour: "#f59e0b" } }),
    prisma.tag.create({ data: { name: "Multi-Carrier", colour: "#3b82f6" } }),
    prisma.tag.create({ data: { name: "Priority Account", colour: "#10b981" } }),
    prisma.tag.create({ data: { name: "At Risk", colour: "#ef4444" } }),
    prisma.tag.create({ data: { name: "New Business", colour: "#06b6d4" } }),
  ]);

  console.log("Created tags:", tags.length);

  // Create sample companies (UK-based)
  const companies = await Promise.all([
    prisma.company.create({
      data: {
        name: "TechVision Ltd",
        tradingName: "TechVision",
        registrationNumber: "12345678",
        vatNumber: "GB 123 4567 89",
        website: "https://techvision.co.uk",
        linkedIn: "https://linkedin.com/company/techvision",
        industry: "Technology",
        annualRevenue: "FROM_5M_TO_10M",
        size: "MEDIUM",
        mainPhone: "+44 20 1234 5678",
        mainEmail: "info@techvision.co.uk",
        addressLine1: "123 Silicon Street",
        addressLine2: "Suite 200",
        city: "London",
        county: "Greater London",
        postcode: "SW1A 1AA",
        country: "United Kingdom",
        status: "ACTIVE_CUSTOMER",
        leadPriority: "HIGH",
        source: "Website",
        description: "Leading software solutions provider",
        ecommercePlatforms: ["Shopify", "Amazon"],
        currentCouriers: ["DPD", "Royal Mail"],
        parcelsPerWeek: 500,
        marginPerShipment: 2.50,
        totalWeeklyMargin: 1250.00,
        competitorPricing: "DHL quoted £3.20 per parcel, Hermes at £2.80",
        ownerId: adminUser.id,
        tags: {
          create: [
            { tagId: tags[0].id },
            { tagId: tags[2].id },
            { tagId: tags[4].id },
          ],
        },
      },
    }),
    prisma.company.create({
      data: {
        name: "Global Innovations Ltd",
        tradingName: "Global Innovations",
        registrationNumber: "87654321",
        vatNumber: "GB 987 6543 21",
        website: "https://globalinnovations.com",
        linkedIn: "https://linkedin.com/company/global-innovations",
        industry: "Professional Services",
        annualRevenue: "FROM_10M_TO_50M",
        size: "LARGE",
        mainPhone: "+44 161 234 5678",
        mainEmail: "hello@globalinnovations.com",
        addressLine1: "456 Innovation Drive",
        city: "Manchester",
        county: "Greater Manchester",
        postcode: "M1 1AA",
        country: "United Kingdom",
        status: "ACTIVE_CUSTOMER",
        leadPriority: "HIGH",
        source: "Referral",
        description: "Business and technology consulting firm",
        ecommercePlatforms: [],
        currentCouriers: ["DHL", "UPS"],
        parcelsPerWeek: 200,
        marginPerShipment: 3.10,
        totalWeeklyMargin: 620.00,
        ownerId: adminUser.id,
        tags: {
          create: [
            { tagId: tags[1].id },
            { tagId: tags[3].id },
          ],
        },
      },
    }),
    prisma.company.create({
      data: {
        name: "Strategic Partners Ltd",
        tradingName: "Strategic Partners",
        registrationNumber: "11223344",
        vatNumber: "GB 112 2334 4",
        website: "https://stratpartners.uk",
        linkedIn: "https://linkedin.com/company/strategic-partners",
        industry: "Retail",
        annualRevenue: "FROM_1M_TO_5M",
        size: "SMALL",
        mainPhone: "+44 121 234 5678",
        mainEmail: "contact@stratpartners.uk",
        addressLine1: "789 Enterprise Road",
        city: "Birmingham",
        county: "West Midlands",
        postcode: "B1 1AA",
        country: "United Kingdom",
        status: "PROSPECT",
        leadPriority: "MEDIUM",
        source: "Cold Outreach",
        description: "Enterprise solutions and services",
        ecommercePlatforms: ["Shopify", "eBay", "Etsy"],
        currentCouriers: ["Royal Mail", "Hermes / Evri"],
        parcelsPerWeek: 150,
        marginPerShipment: 1.80,
        totalWeeklyMargin: 270.00,
        competitorPricing: "Current provider charging £2.50 per parcel, looking for better rates",
        ownerId: salesRep1.id,
        tags: {
          create: [
            { tagId: tags[2].id },
            { tagId: tags[6].id },
          ],
        },
      },
    }),
    prisma.company.create({
      data: {
        name: "Digital Future Ltd",
        tradingName: "Digital Future",
        registrationNumber: "55667788",
        vatNumber: "GB 556 6778 8",
        website: "https://digitalfuture.co.uk",
        linkedIn: "https://linkedin.com/company/digital-future",
        industry: "Ecommerce",
        annualRevenue: "FROM_500K_TO_1M",
        size: "SMALL",
        mainPhone: "+44 117 234 5678",
        mainEmail: "hello@digitalfuture.co.uk",
        addressLine1: "321 Marketing Plaza",
        city: "Bristol",
        county: "Bristol",
        postcode: "BS1 1AA",
        country: "United Kingdom",
        status: "QUALIFIED",
        leadPriority: "LOW",
        source: "LinkedIn",
        description: "Digital marketing and advertising services",
        ecommercePlatforms: ["WooCommerce", "TikTok Shop"],
        currentCouriers: ["Yodel"],
        parcelsPerWeek: 50,
        marginPerShipment: 1.20,
        totalWeeklyMargin: 60.00,
        ownerId: salesRep2.id,
        tags: {
          create: [
            { tagId: tags[2].id },
          ],
        },
      },
    }),
    prisma.company.create({
      data: {
        name: "Enterprise Cloud Ltd",
        tradingName: "Enterprise Cloud",
        registrationNumber: "99887766",
        vatNumber: "GB 998 8776 6",
        website: "https://enterprisecloud.co.uk",
        linkedIn: "https://linkedin.com/company/enterprise-cloud",
        industry: "Technology",
        annualRevenue: "FROM_5M_TO_10M",
        size: "MEDIUM",
        mainPhone: "+44 131 234 5678",
        mainEmail: "support@enterprisecloud.co.uk",
        addressLine1: "654 Cloud Lane",
        city: "Edinburgh",
        county: "Edinburgh",
        postcode: "EH1 1AA",
        country: "United Kingdom",
        status: "ACTIVE_CUSTOMER",
        leadPriority: "MEDIUM",
        source: "GHL",
        description: "Cloud infrastructure and hosting provider",
        ecommercePlatforms: ["Amazon", "Shopify", "BigCommerce"],
        currentCouriers: ["DPD", "FedEx", "ParcelForce"],
        parcelsPerWeek: 1200,
        marginPerShipment: 1.95,
        totalWeeklyMargin: 2340.00,
        competitorPricing: "DHL Express: £4.50/parcel, TNT: £3.80/parcel",
        ownerId: salesRep1.id,
        tags: {
          create: [
            { tagId: tags[0].id },
            { tagId: tags[1].id },
            { tagId: tags[3].id },
            { tagId: tags[4].id },
          ],
        },
      },
    }),
  ]);

  console.log("Created companies:", companies.length);

  // Create sample contacts
  const contacts = await Promise.all([
    prisma.contact.create({
      data: {
        firstName: "John",
        lastName: "Smith",
        email: "john.smith@techvision.co.uk",
        mobile: "+44 7700 1234 56",
        directPhone: "+44 20 1234 5679",
        jobTitle: "Chief Technology Officer",
        department: "Technology",
        linkedIn: "https://linkedin.com/in/johnsmith",
        isPrimaryContact: true,
        isDecisionMaker: true,
        status: "CUSTOMER",
        companyId: companies[0].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "Sarah",
        lastName: "Johnson",
        email: "sarah.johnson@techvision.co.uk",
        mobile: "+44 7700 1234 57",
        directPhone: "+44 20 1234 5680",
        jobTitle: "Project Manager",
        department: "Delivery",
        linkedIn: "https://linkedin.com/in/sarahjohnson",
        isDecisionMaker: false,
        status: "ACTIVE",
        companyId: companies[0].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "Michael",
        lastName: "Brown",
        email: "michael.brown@globalinnovations.com",
        mobile: "+44 7700 1234 58",
        directPhone: "+44 161 234 5679",
        jobTitle: "Managing Director",
        department: "Leadership",
        linkedIn: "https://linkedin.com/in/michaelbrown",
        isPrimaryContact: true,
        isDecisionMaker: true,
        status: "CUSTOMER",
        companyId: companies[1].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "Emily",
        lastName: "Davis",
        email: "emily.davis@stratpartners.uk",
        mobile: "+44 7700 1234 59",
        directPhone: "+44 121 234 5679",
        jobTitle: "Business Development Manager",
        department: "Sales",
        linkedIn: "https://linkedin.com/in/emilydavis",
        isPrimaryContact: true,
        isDecisionMaker: true,
        status: "LEAD",
        companyId: companies[2].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "David",
        lastName: "Wilson",
        email: "david.wilson@digitalfuture.co.uk",
        mobile: "+44 7700 1234 60",
        directPhone: "+44 117 234 5679",
        jobTitle: "Marketing Director",
        department: "Marketing",
        linkedIn: "https://linkedin.com/in/davidwilson",
        isDecisionMaker: false,
        status: "ACTIVE",
        companyId: companies[3].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "Jennifer",
        lastName: "Martinez",
        email: "jennifer.martinez@enterprisecloud.co.uk",
        mobile: "+44 7700 1234 61",
        directPhone: "+44 131 234 5679",
        jobTitle: "Head of Operations",
        department: "Operations",
        linkedIn: "https://linkedin.com/in/jennifermartinez",
        isPrimaryContact: true,
        isDecisionMaker: true,
        status: "CUSTOMER",
        companyId: companies[4].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "Robert",
        lastName: "Taylor",
        email: "robert.taylor@globalinnovations.com",
        mobile: "+44 7700 1234 62",
        directPhone: "+44 161 234 5680",
        jobTitle: "Senior Consultant",
        department: "Consulting",
        linkedIn: "https://linkedin.com/in/roberttaylor",
        isDecisionMaker: false,
        status: "ACTIVE",
        companyId: companies[1].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "Lisa",
        lastName: "Anderson",
        email: "lisa.anderson@techvision.co.uk",
        mobile: "+44 7700 1234 63",
        directPhone: "+44 20 1234 5681",
        jobTitle: "Head of Sales",
        department: "Sales",
        linkedIn: "https://linkedin.com/in/lisaanderson",
        isDecisionMaker: false,
        status: "CUSTOMER",
        companyId: companies[0].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "James",
        lastName: "Garcia",
        email: "james.garcia@digitalfuture.co.uk",
        mobile: "+44 7700 1234 64",
        directPhone: "+44 117 234 5680",
        jobTitle: "Creative Lead",
        department: "Creative",
        linkedIn: "https://linkedin.com/in/jamesgarcia",
        isDecisionMaker: false,
        status: "LEAD",
        companyId: companies[3].id,
      },
    }),
    prisma.contact.create({
      data: {
        firstName: "Patricia",
        lastName: "Robinson",
        email: "patricia.robinson@enterprisecloud.co.uk",
        mobile: "+44 7700 1234 65",
        directPhone: "+44 131 234 5680",
        jobTitle: "Infrastructure Manager",
        department: "Operations",
        linkedIn: "https://linkedin.com/in/patriciarobinson",
        isDecisionMaker: false,
        status: "ACTIVE",
        companyId: companies[4].id,
      },
    }),
  ]);

  console.log("Created contacts:", contacts.length);

  // Create sample deals
  const deals = await Promise.all([
    prisma.deal.create({
      data: {
        title: "TechVision Platform Implementation",
        value: 50000,
        currency: "GBP",
        probability: 90,
        expectedCloseDate: new Date(new Date().getTime() + 30 * 24 * 60 * 60 * 1000),
        description: "Enterprise platform implementation project",
        stageId: stages[12].id, // Go Live
        ownerId: adminUser.id,
        companyId: companies[0].id,
        contacts: {
          connect: [{ id: contacts[0].id }, { id: contacts[1].id }],
        },
        closedAt: new Date(),
      },
    }),
    prisma.deal.create({
      data: {
        title: "Global Innovations Consulting Engagement",
        value: 85000,
        currency: "GBP",
        probability: 75,
        expectedCloseDate: new Date(new Date().getTime() + 45 * 24 * 60 * 60 * 1000),
        description: "Strategic consulting engagement for digital transformation",
        stageId: stages[7].id, // Active Follow-Up
        ownerId: adminUser.id,
        companyId: companies[1].id,
        contacts: {
          connect: [{ id: contacts[2].id }, { id: contacts[6].id }],
        },
      },
    }),
    prisma.deal.create({
      data: {
        title: "Strategic Partners Partnership Deal",
        value: 35000,
        currency: "GBP",
        probability: 50,
        expectedCloseDate: new Date(new Date().getTime() + 60 * 24 * 60 * 60 * 1000),
        description: "Long-term partnership and service agreement",
        stageId: stages[5].id, // Pricing Sent
        ownerId: salesRep1.id,
        companyId: companies[2].id,
        contacts: {
          connect: [{ id: contacts[3].id }],
        },
      },
    }),
    prisma.deal.create({
      data: {
        title: "Digital Future Marketing Campaign",
        value: 25000,
        currency: "GBP",
        probability: 30,
        expectedCloseDate: new Date(new Date().getTime() + 75 * 24 * 60 * 60 * 1000),
        description: "Comprehensive digital marketing campaign",
        stageId: stages[3].id, // Qualified Lead
        ownerId: salesRep2.id,
        companyId: companies[3].id,
        contacts: {
          connect: [{ id: contacts[4].id }, { id: contacts[8].id }],
        },
      },
    }),
    prisma.deal.create({
      data: {
        title: "Enterprise Cloud Infrastructure Setup",
        value: 120000,
        currency: "GBP",
        probability: 60,
        expectedCloseDate: new Date(new Date().getTime() + 90 * 24 * 60 * 60 * 1000),
        description: "Multi-region cloud infrastructure implementation",
        stageId: stages[8].id, // Demo Booked
        ownerId: salesRep1.id,
        companyId: companies[4].id,
        contacts: {
          connect: [{ id: contacts[5].id }, { id: contacts[9].id }],
        },
      },
    }),
  ]);

  console.log("Created deals:", deals.length);

  // Create sample activities
  await Promise.all([
    prisma.activity.create({
      data: {
        type: "CALL",
        subject: "Initial consultation with John Smith",
        description: "Discussed project requirements and timeline",
        ownerId: adminUser.id,
        contactId: contacts[0].id,
        companyId: companies[0].id,
        dueDate: new Date(),
        completedAt: new Date(),
      },
    }),
    prisma.activity.create({
      data: {
        type: "EMAIL",
        subject: "Proposal sent to Global Innovations",
        description: "Sent comprehensive proposal document",
        ownerId: adminUser.id,
        contactId: contacts[2].id,
        companyId: companies[1].id,
        dealId: deals[1].id,
        dueDate: new Date(),
        completedAt: new Date(),
      },
    }),
    prisma.activity.create({
      data: {
        type: "MEETING",
        subject: "Follow-up meeting with Strategic Partners",
        description: "Discuss proposal feedback and next steps",
        ownerId: adminUser.id,
        contactId: contacts[3].id,
        companyId: companies[2].id,
        dealId: deals[2].id,
        dueDate: new Date(new Date().getTime() + 3 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.activity.create({
      data: {
        type: "TASK",
        subject: "Prepare contract for Digital Future",
        description: "Draft and review contract terms",
        ownerId: adminUser.id,
        companyId: companies[3].id,
        dealId: deals[3].id,
        dueDate: new Date(new Date().getTime() + 5 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.activity.create({
      data: {
        type: "FOLLOW_UP",
        subject: "Check on Enterprise Cloud deal progress",
        description: "Verify infrastructure requirements with team",
        ownerId: adminUser.id,
        contactId: contacts[5].id,
        companyId: companies[4].id,
        dealId: deals[4].id,
        dueDate: new Date(new Date().getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  console.log("Created activities");

  // Create sample notes
  await Promise.all([
    prisma.note.create({
      data: {
        content: "John Smith mentioned they are looking to modernise their tech stack. Good fit for our platform.",
        authorId: adminUser.id,
        contactId: contacts[0].id,
        companyId: companies[0].id,
      },
    }),
    prisma.note.create({
      data: {
        content: "Michael is the final decision maker. Need to involve him in next call.",
        authorId: adminUser.id,
        contactId: contacts[2].id,
        companyId: companies[1].id,
        dealId: deals[1].id,
      },
    }),
    prisma.note.create({
      data: {
        content: "Emily expressed interest in our services but needs board approval.",
        authorId: adminUser.id,
        contactId: contacts[3].id,
        companyId: companies[2].id,
        dealId: deals[2].id,
      },
    }),
    prisma.note.create({
      data: {
        content: "Budget confirmation received. Ready to proceed with contract.",
        authorId: adminUser.id,
        contactId: contacts[5].id,
        companyId: companies[4].id,
        dealId: deals[4].id,
      },
    }),
  ]);

  console.log("Created notes");
  console.log("Database seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
