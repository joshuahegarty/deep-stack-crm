import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const stages = await prisma.pipelineStage.findMany({
      orderBy: {
        order: "asc",
      },
    });

    return NextResponse.json(stages);
  } catch (error) {
    console.error("Error fetching pipeline stages:", error);
    return NextResponse.json(
      { error: "Failed to fetch pipeline stages" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, order, colour, probability, isWon, isLost } = body;

    if (!name || order === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: name, order" },
        { status: 400 }
      );
    }

    const stage = await prisma.pipelineStage.create({
      data: {
        name,
        order,
        colour,
        probability,
        isWon,
        isLost,
      },
    });

    return NextResponse.json(stage, { status: 201 });
  } catch (error) {
    console.error("Error creating pipeline stage:", error);
    return NextResponse.json(
      { error: "Failed to create pipeline stage" },
      { status: 500 }
    );
  }
}
