import { Router, type IRouter } from "express";
import { desc } from "drizzle-orm";
import { db, leadsTable, insertLeadSchema } from "@workspace/db";
import { requireAdmin } from "../middleware/require-admin";

const router: IRouter = Router();

router.post("/leads", async (req, res) => {
  const parsed = insertLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: "Invalid lead details" });
    return;
  }
  try {
    const [lead] = await db.insert(leadsTable).values(parsed.data).returning({ id: leadsTable.id });
    if (!lead) throw new Error("Lead insert returned no row");
    res.status(201).json({ success: true, lead_id: lead.id });
  } catch (err) {
    req.log.error({ err }, "Failed to save lead");
    res.status(500).json({ success: false, error: "Failed to save lead" });
  }
});

router.get("/admin/leads", requireAdmin, async (req, res) => {
  try {
    const leads = await db.select().from(leadsTable)
      .orderBy(desc(leadsTable.created_at), desc(leadsTable.id));
    res.json({ count: leads.length, leads });
  } catch (err) {
    req.log.error({ err }, "Failed to load leads");
    res.status(500).json({ error: "Failed to load leads" });
  }
});

export default router;
