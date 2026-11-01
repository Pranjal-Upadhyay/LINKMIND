import { NextRequest, NextResponse } from "next/server";
import {
  addTopicOption,
  getDashboardStats,
  getExistingTopicOptions,
  getNotionRecords,
  updateNotionRecord,
} from "@/lib/notion/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stats = await getDashboardStats();
    const schemaTopics = await getExistingTopicOptions();

    // Map each topic to detailed information
    const topicsMap = new Map<
      string,
      { name: string; count: number; sampleLinks: any[] }
    >();

    stats.topics.forEach((t) => {
      topicsMap.set(t.name, {
        name: t.name,
        count: t.count,
        sampleLinks: [],
      });
    });

    // Populate sample links for each topic from recent activity
    stats.recentActivity.forEach((link) => {
      if (link.topic && topicsMap.has(link.topic)) {
        const item = topicsMap.get(link.topic)!;
        if (item.sampleLinks.length < 3) {
          item.sampleLinks.push({
            id: link.id,
            name: link.name,
            url: link.url,
            summary: link.summary,
            relevance: link.relevance,
          });
        }
      }
    });

    return NextResponse.json({
      topics: Array.from(topicsMap.values()),
      schemaOptions: schemaTopics,
      totalTopics: topicsMap.size,
    });
  } catch (error: any) {
    console.error("[API /api/topics GET] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to fetch topics" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, name, sourceTopic, targetTopic } = body;

    // Action 1: Create a new topic
    if (action === "create" || (!action && name)) {
      const topicName = (name || "").trim();
      if (!topicName) {
        return NextResponse.json({ error: "Topic name is required." }, { status: 400 });
      }

      const success = await addTopicOption(topicName);
      return NextResponse.json({
        success,
        message: success
          ? `Topic "${topicName}" added to schema.`
          : `Failed to add topic "${topicName}".`,
      });
    }

    // Action 2: Merge topics (reassign all links with sourceTopic to targetTopic)
    if (action === "merge") {
      if (!sourceTopic || !targetTopic) {
        return NextResponse.json(
          { error: "Both sourceTopic and targetTopic are required for merge." },
          { status: 400 }
        );
      }

      // Fetch all links belonging to sourceTopic
      const { records } = await getNotionRecords({
        topic: sourceTopic,
        pageSize: 100,
      });

      let updatedCount = 0;
      for (const rec of records) {
        try {
          await updateNotionRecord(rec.id, { topic: targetTopic });
          updatedCount++;
        } catch (e: any) {
          console.warn(`[Merge Topic] Failed to update link ${rec.id}:`, e.message);
        }
      }

      // Ensure target topic option exists in schema
      await addTopicOption(targetTopic);

      return NextResponse.json({
        success: true,
        message: `Merged ${updatedCount} links from "${sourceTopic}" into "${targetTopic}".`,
        updatedCount,
      });
    }

    // Action 3: Rename topic (updates all links and registers new name)
    if (action === "rename") {
      const { oldName, newName } = body;
      if (!oldName || !newName) {
        return NextResponse.json(
          { error: "Both oldName and newName are required for rename." },
          { status: 400 }
        );
      }

      await addTopicOption(newName.trim());

      const { records } = await getNotionRecords({
        topic: oldName,
        pageSize: 100,
      });

      let updatedCount = 0;
      for (const rec of records) {
        try {
          await updateNotionRecord(rec.id, { topic: newName.trim() });
          updatedCount++;
        } catch (e: any) {
          console.warn(`[Rename Topic] Failed to update link ${rec.id}:`, e.message);
        }
      }

      return NextResponse.json({
        success: true,
        message: `Renamed "${oldName}" to "${newName}" across ${updatedCount} links.`,
        updatedCount,
      });
    }

    return NextResponse.json({ error: "Invalid action specified." }, { status: 400 });
  } catch (error: any) {
    console.error("[API /api/topics POST] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to perform topic operation" },
      { status: 500 }
    );
  }
}
