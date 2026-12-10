function webUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

export function publicationLink(paper) {
  for (const value of [paper.sourceUrl, paper.doi]) {
    const url = webUrl(value);
    if (url && !/^(?:(?:www|api)\.)?openalex\.org$/i.test(url.hostname))
      return { href: url.href, label: "View publication" };
  }
  const record = webUrl(paper.openAlexId);
  return record && /^(?:www\.)?openalex\.org$/i.test(record.hostname)
    ? { href: record.href, label: "View on OpenAlex" }
    : null;
}
