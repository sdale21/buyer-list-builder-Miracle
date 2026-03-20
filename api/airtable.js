export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const key = process.env.AIRTABLE_API_KEY;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!key || !base) return res.status(500).json({ error: 'Airtable not configured' });

  const { type, recordId } = req.query;
  const headers = { 'Authorization': `Bearer ${key}` };

  async function fetchAll(table) {
    let all = [], offset = null;
    do {
      const url = `https://api.airtable.com/v0/${base}/${encodeURIComponent(table)}?pageSize=100${offset ? '&offset=' + offset : ''}`;
      const r = await fetch(url, { headers });
      const d = await r.json();
      if (d.error) throw new Error(`${table}: ${d.error.message || d.error}`);
      (d.records || []).forEach(rec => all.push(rec));
      offset = d.offset;
    } while (offset);
    return all;
  }

  try {
    if (type === 'deals') {
      const records = await fetchAll('Deal Pipeline List');
      return res.status(200).json({ records });
    }

    if (type === 'opps') {
      const records = await fetchAll('Buyer Opportunity List');
      return res.status(200).json({ records });
    }

    if (type === 'record' && recordId) {
      // Try both tables
      for (const table of ['Deal Pipeline List', 'Buyer Opportunity List']) {
        try {
          const r = await fetch(`https://api.airtable.com/v0/${base}/${encodeURIComponent(table)}/${recordId}`, { headers });
          const d = await r.json();
          if (d.id) return res.status(200).json({ ...d, _table: table });
        } catch {}
      }
      return res.status(404).json({ error: 'Record not found' });
    }

    if (type === 'tables') {
      const r = await fetch(`https://api.airtable.com/v0/meta/bases/${base}/tables`, { headers });
      const d = await r.json();
      return res.status(200).json(d);
    }

    return res.status(400).json({ error: 'Invalid type' });
  } catch(e) {
    return res.status(500).json({ error: e.message });
  }
}
