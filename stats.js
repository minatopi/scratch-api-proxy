const base = "https://api.scratch.mit.edu/studios/52170064";

export async function studioStats() {
  const signal = AbortSignal.timeout(24000);
  async function read(path) {
    const response = await fetch(base + path, { signal });
    if (!response.ok) throw Error(String(response.status));
    return response.json();
  }
  async function page(kind, index) {
    const rows = await read("/" + kind + "?limit=40&offset=" + index * 40);
    if (!Array.isArray(rows)) throw Error(kind);
    return rows;
  }
  async function count(kind) {
    let low = -1, high = Infinity;
    for (let i = 0; i < 36; i++) {
      const index = high === Infinity ? Math.max(0, 2 * low + 1) : Math.floor((low + high) / 2);
      const rows = await page(kind, index);
      if (rows.length === 40) low = index;
      else if (rows.length) return index * 40 + rows.length;
      else high = index;
      if (high === low + 1) return high * 40;
    }
    throw Error(kind);
  }
  async function comments() {
    const seen = new Map();
    for (let i = 0; i < 200; i++) {
      const rows = await page("comments", i);
      for (const row of rows) {
        if (row.id == null) throw Error("Missing comment ID");
        seen.set(row.id, row.reply_count);
      }
      if (rows.length < 40) {
        let total = seen.size;
        for (const n of seen.values()) {
          if (!Number.isSafeInteger(n) || n < 0) return [seen.size, null];
          total += n;
        }
        return [seen.size, total];
      }
    }
    throw Error("Comment limit exceeded");
  }
  const [studio, curators, projects, totals] = await Promise.allSettled([
    read(""), count("curators"), count("projects"), comments()
  ]);
  const stats = studio.value?.stats;
  return {
    managers: stats?.managers ?? null,
    followers: stats?.followers ?? null,
    curators: curators.value ?? null,
    projects: projects.value ?? null,
    comments: totals.value?.[0] ?? null,
    commentsWithReplies: totals.value?.[1] ?? null,
    updated: Date.now()
  };
}
