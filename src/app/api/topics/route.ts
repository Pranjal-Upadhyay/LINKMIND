import { NextRequest, NextResponse } from "next/server";
import {
  addTopicOption,
  getDashboardStats,
  getAllNotionRecords,
  getEveryRecord,
  getExistingTopicOptions,
  updateNotionRecord,
} from "@/lib/notion/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Move every link from one topic to another, stopping before the request times out. */
async function moveLinks(fromTopic: string, toTopic: string) {
  const deadline = Date.now() + 45_000;
  const queue = await getAllNotionRecords({ topic: fromTopic });
  let updatedCount = 0;
  let failedCount = 0;

  const worker = async () => {
    while (queue.length > 0 && Date.now() < deadline) {
      const record = queue.shift()!;
      try {
        await updateNotionRecord(record.id, { topic: toTopic });
        updatedCount++;
      } catch (e: any) {
        failedCount++;
        console.warn(`[Move Topic] Failed to update link ${record.id}:`, e.message);
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  const remaining = queue.length + failedCount;
  return {
    updatedCount,
    remaining,
    note: remaining > 0 ? ` ${remaining} are left. Run it again to finish.` : "",
  };
}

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

    // Populate sample links for each topic, newest first
    (await getEveryRecord()).forEach((link) => {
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

      // Ensure target topic option exists in schema
      await addTopicOption(targetTopic);
      const { updatedCount, remaining, note } = await moveLinks(sourceTopic, targetTopic);

      return NextResponse.json({
        success: true,
        message: `Merged ${updatedCount} links from "${sourceTopic}" into "${targetTopic}".${note}`,
        updatedCount,
        remaining,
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

      const { updatedCount, remaining, note } = await moveLinks(oldName, newName.trim());

      return NextResponse.json({
        success: true,
        message: `Renamed "${oldName}" to "${newName}" across ${updatedCount} links.${note}`,
        updatedCount,
        remaining,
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
