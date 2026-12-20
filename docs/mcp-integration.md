# CampusBite MCP Integration

## 1. Server Overview
- **Server Implementation**: `mcp/campusbite-mcp-server.mjs`
- **Transport**: JSON-RPC 2.0 over `stdio` (Model Context Protocol `2024-11-05`)
- **Credentials & Security**: Uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` only. **Never** uses or exposes `SUPABASE_SECRET_KEY`. All queries respect Supabase Row Level Security (RLS) and ownership parameters.

## 2. Exposed Read-Only Tools
1. `list_restaurants` — Returns active CampusBite demo restaurants (`limit` optional).
2. `get_menu_availability` — Returns menu items and `is_available` status for `restaurant_id`.
3. `check_pickup_slot_availability` — Returns active pickup slots with `remaining_capacity` (`pickup_date` optional).
4. `get_pickup_hub_info` — Returns configured hub name, location, and instructions from `pickup_hub_config`.
5. `get_order_status` — Returns order status for `order_id` scoped to `student_id`.
6. `get_group_order_summary` — Calls `get_group_order_detail(group_id, student_id)` for authorized group members.

## 3. Client Configuration Example
```json
{
  "mcpServers": {
    "campusbite": {
      "command": "node",
      "args": ["mcp/campusbite-mcp-server.mjs"],
      "cwd": "c:\\Users\\bajaj\\OneDrive\\Documents\\campusbite_swiggy"
    }
  }
}
```
