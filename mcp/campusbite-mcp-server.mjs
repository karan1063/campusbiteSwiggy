#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const fromFile = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      if (!line || line.startsWith("#") || !line.includes("=")) continue;
      const idx = line.indexOf("=");
      fromFile[line.slice(0, idx).trim()] = line
        .slice(idx + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
    }
  }
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || fromFile.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    fromFile.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!rawUrl || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    );
  }
  let url = rawUrl.trim();
  try {
    url = new URL(url).origin;
  } catch {
    url = url.replace(/\/+$/, "");
  }
  return createClient(url, key.trim(), {
    auth: { persistSession: false },
  });
}

const supabase = loadEnv();

const TOOLS = [
  {
    name: "list_restaurants",
    description: "List active CampusBite demo restaurants and their cuisines.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number", description: "Max restaurants (1-50)", default: 20 },
      },
    },
  },
  {
    name: "get_menu_availability",
    description: "Read available menu items and prices for a given restaurant ID.",
    inputSchema: {
      type: "object",
      properties: {
        restaurant_id: { type: "string", description: "Restaurant UUID" },
      },
      required: ["restaurant_id"],
    },
  },
  {
    name: "check_pickup_slot_availability",
    description: "Check active campus pickup slots and remaining capacity.",
    inputSchema: {
      type: "object",
      properties: {
        pickup_date: { type: "string", description: "Optional YYYY-MM-DD filter" },
      },
    },
  },
  {
    name: "get_pickup_hub_info",
    description: "Retrieve configured CampusBite pickup hub name, location, and instructions.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_order_status",
    description: "Read order status for a specific student's order ID.",
    inputSchema: {
      type: "object",
      properties: {
        order_id: { type: "string" },
        student_id: { type: "string" },
      },
      required: ["order_id", "student_id"],
    },
  },
  {
    name: "get_group_order_summary",
    description: "Retrieve group order summary for an authorized member.",
    inputSchema: {
      type: "object",
      properties: {
        group_id: { type: "string" },
        student_id: { type: "string" },
      },
      required: ["group_id", "student_id"],
    },
  },
];

async function handleToolCall(name, args = {}) {
  if (name === "list_restaurants") {
    const limit = Math.min(50, Math.max(1, Number(args.limit ?? 20)));
    const { data, error } = await supabase
      .from("restaurants")
      .select("id, name, cuisine, address, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(limit);
    if (error) throw new Error(error.message);
    return data;
  }

  if (name === "get_menu_availability") {
    if (!args.restaurant_id) throw new Error("restaurant_id is required");
    const { data, error } = await supabase
      .from("menu_items")
      .select("id, name, category, price, is_available")
      .eq("restaurant_id", args.restaurant_id)
      .order("name", { ascending: true });
    if (error) throw new Error(error.message);
    return data;
  }

  if (name === "check_pickup_slot_availability") {
    let query = supabase
      .from("pickup_slots")
      .select("id, pickup_date, start_time, end_time, capacity, current_bookings, is_active")
      .eq("is_active", true)
      .order("pickup_date", { ascending: true });
    if (args.pickup_date) query = query.eq("pickup_date", args.pickup_date);
    const { data, error } = await query.limit(20);
    if (error) throw new Error(error.message);
    return (data ?? []).map((s) => ({
      ...s,
      remaining_capacity: Math.max(0, s.capacity - s.current_bookings),
    }));
  }

  if (name === "get_pickup_hub_info") {
    const { data, error } = await supabase
      .from("pickup_hub_config")
      .select("hub_name, location_description, instructions, updated_at")
      .eq("id", 1)
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  if (name === "get_order_status") {
    if (!args.order_id || !args.student_id) {
      throw new Error("order_id and student_id are required");
    }
    const { data, error } = await supabase
      .from("orders")
      .select("id, order_status, payment_status, total_amount, pickup_code, created_at")
      .eq("id", args.order_id)
      .eq("student_id", args.student_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? { accessible: false, reason: "Restricted by RLS or order not found" };
  }

  if (name === "get_group_order_summary") {
    if (!args.group_id || !args.student_id) {
      throw new Error("group_id and student_id are required");
    }
    const { data, error } = await supabase.rpc("get_group_order_detail", {
      p_group_id: args.group_id,
      p_student_id: args.student_id,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  throw new Error(`Unknown tool: ${name}`);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const id = req.id ?? null;
  const reply = (result) => {
    if (id !== null) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
    }
  };
  const replyError = (code, message) => {
    if (id !== null) {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n"
      );
    }
  };

  try {
    if (req.method === "initialize") {
      reply({
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "campusbite-mcp", version: "1.0.0" },
      });
    } else if (req.method === "notifications/initialized") {
      // no-op notification
    } else if (req.method === "tools/list") {
      reply({ tools: TOOLS });
    } else if (req.method === "tools/call") {
      const { name, arguments: args } = req.params ?? {};
      const data = await handleToolCall(name, args);
      reply({
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      });
    } else {
      replyError(-32601, `Method not found: ${req.method}`);
    }
  } catch (err) {
    replyError(-32000, err instanceof Error ? err.message : "Tool execution failed");
  }
});
