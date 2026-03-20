export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const key = process.env.AIRTABLE_API_KEY;
  const base = process.env.AIRTABLE_BASE_ID;
  
  const { type } = req.query;
  const headers = { 'Authorization': `Bearer ${key}` };

  // Debug endpoint - shows exactly what's happening
  if (type === 'debug') {
    const results = {};
    results.key_prefix = key ? key.substring(0, 15) + '...' : 'MISSING';
    results.base = base || 'MISSING';
    
    // Test 1: Try listing bases
    try {
      const r = await fetch('https://api.airtable.com/v0/meta/bases', { headers });
      const d = await r.json();
      results.bases = d.bases ? d.bases.map(b => ({ id: b.id, name: b.name })) : d;
    } catch(e) { results.bases_error = e.message; }

    // Test 2: Try the exact table URL
    try {
      const url = `https://api.airtable.com/v0/${base}/Deal%20Pipeline%20List?pageSize=1`;
      const r = await fetch(url, { headers });
      const d = await r.json();
      results.deal_test = d.error ? d : { ok: true, count: d.records?.length };
    } catch(e) { results.deal_test_error = e.message; }

    // Test 3: Try Buyer Opportunities List
    try {
      const url = `https://api.airtable.com/v0/${base}/Buyer%20Opportunities%20List?pageSize=1`;
      const r = await fetch(url, { headers });
      const d = await r.json();
      results.opp_test = d.error ? d : { ok: true, count: d.records?.length };
    } catch(e) { results.opp_test_error = e.message; }

    return res.status(200).json(results);
  }

  async function fetchAll(table) {
    let all = [], offset = null;
    do {
      const url = `https://api.airtable.com/v0/${base}/${encodeURIComponent(table)}?pageSize=100${offset ? '&offset=' + offset : ''}`;
      const r = await fetch(url, { headers });
      const d = await r.json();
      if (d.error) throw new Error(JSON.stringify(d.error));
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
      const records = await fetchAll('Buyer Opportunities List');
      return res.status(200).json({ records });
    }
    if (type === 'brands') {
      const records = await fetchAll('Brand List');
      return res.status(200).json({ records });
    }
    return res.status(400).json({ error: 'Invalid type' });
  } catch(e) {
    return res.status(500).json({ error: e.message });
  }
}
