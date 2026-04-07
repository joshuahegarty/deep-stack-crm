import { PrismaClient } from "../src/generated/prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting database seed...");

  // Delete existing data in order (respect foreign keys)
  await prisma.note.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.pipelineStage.deleteMany();
  await prisma.user.deleteMany();

  console.log("Cleared existing data");

  // Create pipeline stages
  const stages = await Promise.all([
    prisma.pipelineStage.create({
      data: {
        name: "Lead In",
        order: 1,
        colour: "#ec4899",
        isDefault: true,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Qualified",
        order: 2,
        colour: "#f59e0b",
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Proposal",
        order: 3,
        colour: "#3b82f6",
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Negotiation",
        order: 4,
        colour: "#8b5cf6",
        isDefault: false,
        isWon: false,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Won",
        order: 5,
        colour: "#10b981",
        isDefault: false,
        isWon: true,
        isLost: false,
      },
    }),
    prisma.pipelineStage.create({
      data: {
        name: "Lost",
        order: 6,
        colour: "#6b7280",
        isDefault: false,
        isWon: false,
        isLost: true,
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
        industry: "Software Development",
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
        source: "Website",
        description: "Leading software solutions provider",
        ownerId: adminUser.id,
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
        industry: "Consulting",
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
        source: "Referral",
        description: "Business and technology consulting firm",
        ownerId: adminUser.id,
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
        industry: "Business Services",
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
        source: "Cold Outreach",
        description: "Enterprise solutions and services",
        ownerId: adminUser.id,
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
        industry: "Digital Marketing",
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
        source: "LinkedIn",
        description: "Digital marketing and advertising services",
        ownerId: adminUser.id,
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
        industry: "Cloud Services",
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
        source: "GHL",
        description: "Cloud infrastructure and hosting provider",
        ownerId: adminUser.id,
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
        isDecisionMaker: true,
        source: "Website",
        status: "CUSTOMER",
        companyId: companies[0].id,
        ownerId: adminUser.id,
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
        source: "LinkedIn",
        status: "ACTIVE",
        companyId: companies[0].id,
        ownerId: adminUser.id,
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
        isDecisionMaker: true,
        source: "Referral",
        status: "CUSTOMER",
        companyId: companies[1].id,
        ownerId: adminUser.id,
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
        isDecisionMaker: true,
        source: "Cold Outreach",
        status: "LEAD",
        companyId: companies[2].id,
        ownerId: adminUser.id,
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
        source: "Website",
        status: "ACTIVE",
        companyId: companies[3].id,
        ownerId: adminUser.id,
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
        isDecisionMaker: true,
        source: "LinkedIn",
        status: "CUSTOMER",
        companyId: companies[4].id,
        ownerId: adminUser.id,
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
        source: "Referral",
        status: "ACTIVE",
        companyId: companies[1].id,
        ownerId: adminUser.id,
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
        source: "Website",
        status: "CUSTOMER",
        companyId: companies[0].id,
        ownerId: adminUser.id,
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
        source: "LinkedIn",
        status: "LEAD",
        companyId: companies[3].id,
        ownerId: adminUser.id,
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
        source: "Cold Outreach",
        status: "ACTIVE",
        companyId: companies[4].id,
        ownerId: adminUser.id,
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
        stageId: stages[4].id, // Won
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
        stageId: stages[3].id, // Negotiation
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
        stageId: stages[2].id, // Proposal
        ownerId: adminUser.id,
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
        stageId: stages[1].id, // Qualified
        ownerId: adminUser.id,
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
        stageId: stages[2].id, // Proposal
        ownerId: adminUser.id,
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
