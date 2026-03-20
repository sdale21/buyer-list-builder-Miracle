export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const key = process.env.AIRTABLE_API_KEY;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!key || !base) return res.status(500).json({ error: 'Airtable not configured' });

  const { type, recordId } = req.query;

  const headers = { 'Authorization': `Bearer ${key}` };

  try {
    if (type === 'deals') {
      // Fetch all deals
      const table = process.env.AIRTABLE_DEALS_TABLE || 'Deals';
      let all = [], offset = null;
      do {
        const url = `https://api.airtable.com/v0/${base}/${encodeURIComponent(table)}?pageSize=100${offset ? '&offset=' + offset : ''}`;
        const r = await fetch(url, { headers });
        const d = await r.json();
        if (d.error) return res.status(400).json({ error: d.error });
        (d.records || []).forEach(rec => all.push({ id: rec.id, name: rec.fields['Name'] || rec.fields['Deal Name'] || rec.fields['Property Name'] || Object.values(rec.fields)[0] || rec.id, fields: rec.fields }));
        offset = d.offset;
      } while (offset);
      return res.status(200).json({ records: all });
    }

    if (type === 'opportunities') {
      // Fetch all opportunities
      const table = process.env.AIRTABLE_OPPS_TABLE || 'Opportunities';
      let all = [], offset = null;
      do {
        const url = `https://api.airtable.com/v0/${base}/${encodeURIComponent(table)}?pageSize=100${offset ? '&offset=' + offset : ''}`;
        const r = await fetch(url, { headers });
        const d = await r.json();
        if (d.error) return res.status(400).json({ error: d.error });
        (d.records || []).forEach(rec => all.push({ id: rec.id, name: rec.fields['Name'] || rec.fields['Opportunity Name'] || rec.fields['Property Name'] || Object.values(rec.fields)[0] || rec.id, fields: rec.fields }));
        offset = d.offset;
      } while (offset);
      return res.status(200).json({ records: all });
    }

    if (type === 'export' && recordId) {
      // Fetch the "Auto Generation Project View Field" data for a specific record
      // Try deals table first, then opportunities
      for (const table of [process.env.AIRTABLE_DEALS_TABLE || 'Deals', process.env.AIRTABLE_OPPS_TABLE || 'Opportunities']) {
        try {
          const url = `https://api.airtable.com/v0/${base}/${encodeURIComponent(table)}/${recordId}`;
          const r = await fetch(url, { headers });
          const d = await r.json();
          if (d.id) {
            return res.status(200).json({ id: d.id, fields: d.fields, table });
          }
        } catch {}
      }
      return res.status(404).json({ error: 'Record not found' });
    }

    if (type === 'tables') {
      // List all tables to help with setup
      const url = `https://api.airtable.com/v0/meta/bases/${base}/tables`;
      const r = await fetch(url, { headers });
      const d = await r.json();
      return res.status(200).json(d);
    }

    return res.status(400).json({ error: 'Invalid type' });
  } catch(e) {
    return res.status(500).json({ error: e.message });
  }
}
