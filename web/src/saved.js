export function restore(raw, stations) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set();
  return data.filter((ids) => {
    if (
      !Array.isArray(ids) ||
      ![1, 2].includes(ids.length) ||
      !ids.every((id) => typeof id === 'string' && Object.hasOwn(stations, id)) ||
      ids[0] === ids[1]
    )
      return false;
    const key = JSON.stringify(ids);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
